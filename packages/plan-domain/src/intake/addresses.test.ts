import { expect, test } from 'vitest'

import { fetchableUrl, isPublicAddress } from './addresses'

test('only a public address may be connected to, in IPv4 and IPv6 and IPv4 inside IPv6 (IN-fetch-guard)', () => {
  for (const ip of [
    '93.184.216.34',
    '13.107.246.40',
    '2606:4700::6810:84e5',
    '::ffff:93.184.216.34',
    '2a00:1450:4001::1',
  ]) {
    expect(isPublicAddress(ip), ip).toBe(true)
  }
  for (const ip of [
    '127.0.0.1',
    '10.1.2.3',
    '172.16.0.1',
    '172.31.255.255',
    '192.168.1.1',
    '169.254.169.254',
    '100.64.0.1',
    '0.0.0.0',
    '224.0.0.1',
    '255.255.255.255',
    '::',
    '::1',
    '::127.0.0.1',
    '::ffff:127.0.0.1',
    '::ffff:7f00:1',
    '::ffff:10.0.0.1',
    '64:ff9b::a00:1',
    '2002:7f00:1::',
    'fc00::1',
    'fd12:3456::1',
    'fe80::1%en0',
    'ff02::1',
    '2001:db8::1',
    'not an address',
    '1.2.3',
  ]) {
    expect(isPublicAddress(ip), ip).toBe(false)
  }
  expect(fetchableUrl('https://huggingface.co/learn/x')).toBe(true)
  expect(fetchableUrl('http://huggingface.co/learn/x')).toBe(false)
  expect(fetchableUrl('https://huggingface.co:8443/learn/x')).toBe(false)
  expect(fetchableUrl('https://a:b@huggingface.co/learn/x')).toBe(false)
  expect(fetchableUrl('https://127.0.0.1/x')).toBe(false)
  expect(fetchableUrl('https://[::1]/x')).toBe(false)
  expect(fetchableUrl('https://[::ffff:a00:1]/x')).toBe(false)
  expect(fetchableUrl('https://93.184.216.34/x')).toBe(true)
})
