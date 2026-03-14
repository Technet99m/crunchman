import { join } from 'path'
import type { Project, DataSource, SavedQuery } from '@crunchman/core'

const DIR = join(process.env.HOME ?? process.env.USERPROFILE ?? '.', '.crunchman')
const PROJECTS_DIR = join(DIR, 'projects')

async function ensureDirExists(path: string): Promise<void> {
  await Bun.$`mkdir -p ${path}`.quiet()
}

async function readJsonFile<T>(filePath: string, fallback: T): Promise<T> {
  const file = Bun.file(filePath)
  if (!(await file.exists())) return fallback
  return file.json() as Promise<T>
}

async function writeJsonFile<T>(filePath: string, data: T): Promise<void> {
  const parts = filePath.split('/')
  const dir = parts.slice(0, -1).join('/')
  await ensureDirExists(dir)
  await Bun.write(filePath, JSON.stringify(data, null, 2))
}

function projectDir(projectId: string): string {
  return join(PROJECTS_DIR, projectId)
}

function projectIndexFile(projectId: string): string {
  return join(projectDir(projectId), 'index.json')
}

function sourceFile(projectId: string, sourceId: string): string {
  return join(projectDir(projectId), 'sources', `${sourceId}.json`)
}

function queryFile(projectId: string, queryId: string): string {
  return join(projectDir(projectId), 'queries', `${queryId}.json`)
}

async function readProjectIndex(): Promise<Project[]> {
  return readJsonFile<Project[]>(join(DIR, 'index.json'), [])
}

async function writeProjectIndex(projects: Project[]): Promise<void> {
  await writeJsonFile(join(DIR, 'index.json'), projects)
}

async function readSourcesForProject(projectId: string): Promise<DataSource[]> {
  const dir = join(projectDir(projectId), 'sources')
  const glob = new Bun.Glob('*.json')
  const results: DataSource[] = []
  try {
    for await (const file of glob.scan({ cwd: dir })) {
      const data = await readJsonFile<DataSource | null>(join(dir, file), null)
      if (data) results.push(data)
    }
  } catch {
    // directory doesn't exist yet
  }
  return results
}

async function readAllSources(): Promise<DataSource[]> {
  const projects = await readProjectIndex()
  const all = await Promise.all(projects.map((p) => readSourcesForProject(p.id)))
  return all.flat()
}

async function findSourceById(id: string): Promise<DataSource | null> {
  const all = await readAllSources()
  return all.find((s) => s.id === id) ?? null
}

async function readQueriesForProject(projectId: string): Promise<SavedQuery[]> {
  const dir = join(projectDir(projectId), 'queries')
  const glob = new Bun.Glob('*.json')
  const results: SavedQuery[] = []
  try {
    for await (const file of glob.scan({ cwd: dir })) {
      const data = await readJsonFile<SavedQuery | null>(join(dir, file), null)
      if (data) results.push(data)
    }
  } catch {
    // directory doesn't exist yet
  }
  return results
}

async function readAllQueries(): Promise<SavedQuery[]> {
  const projects = await readProjectIndex()
  const all = await Promise.all(projects.map((p) => readQueriesForProject(p.id)))
  return all.flat()
}

async function findQueryById(id: string): Promise<SavedQuery | null> {
  const all = await readAllQueries()
  return all.find((q) => q.id === id) ?? null
}

async function migrate(): Promise<void> {
  const oldProjectsFile = join(DIR, 'projects.json')
  const projectsFileObj = Bun.file(oldProjectsFile)
  if (!(await projectsFileObj.exists())) return

  console.log('[storage] Migrating from flat JSON to folder-based storage…')

  const oldSourcesFile = join(DIR, 'sources.json')
  const oldQueriesFile = join(DIR, 'queries.json')

  const oldProjects = await readJsonFile<Project[]>(oldProjectsFile, [])
  const oldSources = await readJsonFile<DataSource[]>(oldSourcesFile, [])
  const oldQueries = await readJsonFile<SavedQuery[]>(oldQueriesFile, [])

  await writeProjectIndex(oldProjects)

  for (const project of oldProjects) {
    await writeJsonFile(projectIndexFile(project.id), project)
  }

  for (const source of oldSources) {
    await writeJsonFile(sourceFile(source.projectId, source.id), source)
  }

  for (const query of oldQueries) {
    const q = query as SavedQuery & { conversation?: unknown[] }
    await writeJsonFile(queryFile(query.projectId, query.id), {
      ...query,
      conversation: q.conversation ?? [],
    })
  }

  await Bun.$`mv ${oldProjectsFile} ${oldProjectsFile}.bak`.quiet()
  if (await Bun.file(oldSourcesFile).exists()) await Bun.$`mv ${oldSourcesFile} ${oldSourcesFile}.bak`.quiet()
  if (await Bun.file(oldQueriesFile).exists()) await Bun.$`mv ${oldQueriesFile} ${oldQueriesFile}.bak`.quiet()

  console.log('[storage] Migration complete.')
}

await migrate()

export const storage = {
  projects: {
    readIndex: readProjectIndex,
    updateIndex: async (fn: (projects: Project[]) => Project[]): Promise<void> => {
      const projects = await readProjectIndex()
      await writeProjectIndex(fn(projects))
    },
    writeProject: async (project: Project): Promise<void> => {
      await writeJsonFile(projectIndexFile(project.id), project)
    },
    deleteProject: async (id: string): Promise<void> => {
      const dir = projectDir(id)
      await Bun.$`rm -rf ${dir}`.quiet()
    },
  },
  sources: {
    readForProject: readSourcesForProject,
    readAll: readAllSources,
    findById: findSourceById,
    write: async (source: DataSource): Promise<void> => {
      await writeJsonFile(sourceFile(source.projectId, source.id), source)
    },
    delete: async (projectId: string, id: string): Promise<void> => {
      const path = sourceFile(projectId, id)
      const file = Bun.file(path)
      if (await file.exists()) await Bun.$`rm ${path}`.quiet()
    },
  },
  queries: {
    readForProject: readQueriesForProject,
    readAll: readAllQueries,
    findById: findQueryById,
    read: async (projectId: string, queryId: string): Promise<SavedQuery | null> => {
      return readJsonFile<SavedQuery | null>(queryFile(projectId, queryId), null)
    },
    write: async (query: SavedQuery): Promise<void> => {
      await writeJsonFile(queryFile(query.projectId, query.id), query)
    },
    delete: async (projectId: string, id: string): Promise<void> => {
      const path = queryFile(projectId, id)
      const file = Bun.file(path)
      if (await file.exists()) await Bun.$`rm ${path}`.quiet()
    },
  },
}
