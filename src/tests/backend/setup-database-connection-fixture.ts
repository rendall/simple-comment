import { once } from "node:events"
import { createConnection, createServer } from "node:net"
import type { AddressInfo, Socket } from "node:net"
import { Transform } from "node:stream"
import { setTimeout as sleep } from "node:timers/promises"
import { BSON } from "mongodb"

export const listenForMongo = async (
  onConnection: (socket: Socket) => void
) => {
  const connections = new Set<Socket>()
  const server = createServer(socket => {
    connections.add(socket)
    socket.on("error", () => socket.destroy())
    socket.once("close", () => connections.delete(socket))
    onConnection(socket)
  })
  server.listen(0, "127.0.0.1")
  await once(server, "listening")
  return {
    port: (server.address() as AddressInfo).port,
    close: async () => {
      for (const socket of connections) socket.destroy()
      await new Promise<void>((resolve, reject) => {
        server.close(error => (error ? reject(error) : resolve()))
      })
    },
  }
}

// The fixture URI uses the driver's default uncompressed MongoDB wire protocol.
// OP_MSG starts with a 16-byte header, 4 flag bytes, and a section-kind byte.
const messageOpCode = 2013
const messageBodyOffset = 21

export const failMongoCommand = (
  socket: Socket,
  request: Buffer,
  code: number
) => {
  const body = BSON.serialize({ ok: 0, code, errmsg: "fixture-driver-error" })
  const response = Buffer.alloc(messageBodyOffset + body.length)
  response.writeInt32LE(response.length, 0)
  response.writeInt32LE(request.readInt32LE(4), 8)
  response.writeInt32LE(messageOpCode, 12)
  response.set(body, messageBodyOffset)
  socket.write(response)
}

export const proxyMongoCommands = async (
  target: string,
  inspect: (
    name: string,
    socket: Socket,
    request: Buffer
  ) => Promise<boolean | void> | boolean | void,
  {
    handshakeDelayMs = 0,
    onConnection,
  }: { handshakeDelayMs?: number; onConnection?: (socket: Socket) => void } = {}
) => {
  const upstreamPort = Number(new URL(target).port)
  return listenForMongo(socket => {
    onConnection?.(socket)
    const upstream = createConnection(upstreamPort, "127.0.0.1")
    upstream.on("error", () => socket.destroy())
    upstream.once("close", () => socket.destroy())
    socket.once("close", () => upstream.destroy())

    const forwardAfter = handshakeDelayMs ? sleep(handshakeDelayMs) : undefined
    let pending = Buffer.alloc(0)
    const requests = new Transform({
      transform(chunk: Buffer, _encoding, done) {
        pending = Buffer.concat([pending, chunk])
        const forward = async () => {
          await forwardAfter
          while (pending.length >= 16) {
            const length = pending.readInt32LE(0)
            if (length < 16) throw new Error("Invalid MongoDB fixture packet")
            if (pending.length < length) break
            const request = pending.subarray(0, length)
            pending = pending.subarray(length)
            if (request.readInt32LE(12) === messageOpCode) {
              const bsonLength = request.readInt32LE(messageBodyOffset)
              const document = BSON.deserialize(
                request.subarray(
                  messageBodyOffset,
                  messageBodyOffset + bsonLength
                )
              )
              const [name] = Object.keys(document)
              if ((await inspect(name, socket, request)) === false) continue
            }
            this.push(request)
          }
        }
        void forward().then(() => done(), done)
      },
    })
    requests.on("error", () => socket.destroy())
    socket.pipe(requests).pipe(upstream)
    upstream.pipe(socket)
  })
}
