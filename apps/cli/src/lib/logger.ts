type Level = 'INFO' | 'WARN' | 'ERROR' | 'DEBUG'

function timestamp() {
  return new Date().toISOString()
}

function print(level: Level, msg: string, meta?: Record<string, unknown>) {
  const base = `[${timestamp()}] ${level.padEnd(5)} ${msg}`
  if (meta && Object.keys(meta).length > 0) {
    console.log(base, JSON.stringify(meta))
  } else {
    console.log(base)
  }
}

export const log = {
  info:  (msg: string, meta?: Record<string, unknown>) => print('INFO',  msg, meta),
  warn:  (msg: string, meta?: Record<string, unknown>) => print('WARN',  msg, meta),
  error: (msg: string, meta?: Record<string, unknown>) => print('ERROR', msg, meta),
  debug: (msg: string, meta?: Record<string, unknown>) => print('DEBUG', msg, meta),
}
