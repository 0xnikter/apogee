import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { access, mkdir } from 'node:fs/promises'
import { closeSync, openSync, constants } from 'node:fs'
import { join, resolve } from 'node:path'
import { parseArgs } from 'node:util'

const root = fileURLToPath(new URL('.', import.meta.url))
const logs = join(root, '.runtime')

export function readOptions(args, launcher = false) {
  const quick = launcher && args.length === 0
  const { values } = parseArgs({
    args,
    options: {
      clients: { type: 'string', default: '1' },
      port: { type: 'string', default: '8787' },
      first: { type: 'string', default: '8898' },
      game: { type: 'string', default: '7798' },
      codec: { type: 'string', default: 'H264' },
      height: { type: 'string' },
      manual: { type: 'boolean' },
      windowed: { type: 'boolean' },
      join: { type: 'boolean' },
      battle: { type: 'boolean' },
    },
  })
  const count = Number(values.clients)
  if (!Number.isInteger(count) || count < 1 || count > 4) throw Error('Choose --clients 1 through 4')
  const [port, first, game] = [values.port, values.first, values.game].map(Number)
  for (const n of [port, first, game]) {
    if (!Number.isInteger(n) || n < 1024 || n > 65531)
      throw Error('Choose ports between 1024 and 65531')
  }
  if (port >= first && port < first + count) throw Error('Page and streamer ports must differ')
  const codec = values.codec.toUpperCase()
  if (!['H264', 'VP8'].includes(codec)) throw Error('Supported codecs are H264 and VP8')
  const height = Number(values.height || (count > 1 ? 540 : 720))
  if (![540, 720, 900, 1080].includes(height))
    throw Error('Supported heights are 540, 720, 900 and 1080')
  return { ...values, port, first, game, count, codec, height, quick }
}

export function clientArgs(opts, index) {
  const remote = opts.join || index > 1
  const scene = remote
    ? '127.0.0.1:' + opts.game
    : '/Engine/Maps/Entry?listen?Sector=1' + (opts.battle ? '?Battle=1' : '')
  return [
    // Shipping ignores the startup map URL. The game's own arguments
    // preserve loopback hosting and travel across both package types.
    ...(opts.quick ? [] : [scene]),
    '-Fly', '-Sector=1',
    '-MULTIHOME=127.0.0.1',
    ...(opts.quick
      ? []
      : remote
        ? ['-ApogeeJoinPort=' + opts.game]
        : ['-ApogeeHost', '-port=' + opts.game, ...(opts.battle ? ['-Duel'] : [])]),
    '-windowed',
    ...(!opts.windowed ? ['-RenderOffscreen'] : []),
    '-ForceRes',
    '-ResX=' + (opts.height * 16) / 9,
    '-ResY=' + opts.height,
    '-NoSplash',
    '-Unattended',
    '-AudioMixer',
    '-NoP4',
    '-NoPause',
    '-NoSteam',
    '-NoScreenMessages',
    '-PixelStreamingConnectionURL=ws://127.0.0.1:' + (opts.first + index - 1),
    '-PixelStreamingID=Apogee' + index,
    '-PixelStreamingAutoStartStream=true',
    '-PixelStreamingInputController=Host',
    '-PixelStreamingAllowPixelStreamingCommands=false',
    '-PixelStreamingWebRTCDisableReceiveAudio=true',
    '-PixelStreamingWebRTCDisableReceiveVideo=true',
    '-PixelStreamingWebRTCFps=30',
    '-PixelStreamingEncoderCodec=' + opts.codec,
    '-ExecCmds=t.MaxFPS 30',
    '-stdout',
    '-FullStdOutLogOutput',
  ]
}

export async function findApp(env = process.env, directory = root) {
  const apps = env.APOGEE_APP
    ? [resolve(env.APOGEE_APP)]
    : ['..', '.', '../Mac', '../Release/Mac', '../Builds/Mac'].flatMap((folder) =>
        ['Apogee.app', 'Apogee-Mac-Shipping.app'].map((name) => join(directory, folder, name)),
      )
  const choices = env.APOGEE_BIN
    ? [resolve(env.APOGEE_BIN)]
    : apps.flatMap((path) =>
        ['Apogee', 'Apogee-Mac-Shipping', 'Apogee-Mac-Development'].map((name) =>
          join(path, 'Contents', 'MacOS', name),
        ),
      )
  for (const candidate of choices) {
    try {
      await access(candidate, constants.X_OK)
      return candidate
    } catch {
      /* Continue through the packaged locations. */
    }
  }
  throw Error('No packaged client found. Set APOGEE_APP to the full path of Apogee.app.')
}

export async function launchClients(opts, slots, onHostExit) {
  const exe = await findApp()
  await mkdir(logs, { recursive: true })
  const children = new Set()
  let stopped = false,
    started = 0,
    timer
  function start() {
    const index = ++started
    const output = openSync(join(logs, 'client-' + index + '.log'), 'w', 0o600)
    const child = spawn(exe, clientArgs(opts, index), { cwd: root, stdio: ['ignore', output, output] })
    closeSync(output)
    children.add(child)
    console.log(
      'Starting UE client ' + index + ' (' + opts.codec + ') • .runtime/client-' + index + '.log',
    )
    child.once('error', (e) => console.error(e.message))
    child.once('close', (code, signal) => {
      children.delete(child)
      if (stopped) return
      console.error(
        'UE client ' +
          index +
          ' exited (' +
          (signal || code) +
          '). See .runtime/client-' +
          index +
          '.log',
      )
      if (index === 1) onHostExit()
    })
    if (started < opts.count) {
      // Let the host initialize before its clients attempt to travel.
      timer = setInterval(() => {
        if (stopped || !slots[index - 1].ready()) return
        clearInterval(timer)
        timer = setTimeout(() => {
          if (!stopped) start()
        }, 3500)
      }, 500)
    }
  }
  start()
  return () => {
    if (stopped) return
    stopped = true
    clearTimeout(timer)
    for (const child of children) child.kill('SIGTERM')
    setTimeout(() => {
      for (const child of children) child.kill('SIGKILL')
    }, 8000).unref()
  }
}
