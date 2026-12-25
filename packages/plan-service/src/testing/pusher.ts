import type { PushOutcome, PushSender } from '../ports'

/** A sender that keeps what it was asked to send. A device whose address ends in `/gone` is gone, one in `/fail` fails. */
export interface MemoryPusher extends PushSender {
  readonly sent: { readonly endpoint: string; readonly body: string; readonly ttl: number }[]
}

export function createMemoryPusher(): MemoryPusher {
  const sent: MemoryPusher['sent'] = []
  return {
    publicKey: 'memory-public-key',
    sent,
    send: ({ endpoint }, body, ttl): Promise<PushOutcome> => {
      if (endpoint.endsWith('/gone')) return Promise.resolve('gone')
      if (endpoint.endsWith('/fail')) return Promise.resolve('failed')
      sent.push({ endpoint, body, ttl })
      return Promise.resolve('sent')
    },
  }
}
