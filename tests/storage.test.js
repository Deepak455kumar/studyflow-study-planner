import test from 'node:test'
import assert from 'node:assert/strict'
import { IDBFactory } from 'fake-indexeddb'
import { emptyData, finishTimer, MINUTE, newTimer } from '../src/model.js'
import { openStudyDB, readData, writeData } from '../src/storage.js'

test('IndexedDB persists changes across reopened connections', async () => {
  const factory = new IDBFactory()
  const first = await openStudyDB(factory)
  assert.deepEqual(await readData(first), emptyData())
  await writeData(first, (previous) => ({ ...previous, goals: { daily: 40, weekly: 200 } }))
  first.close()
  const second = await openStudyDB(factory)
  assert.deepEqual((await readData(second)).goals, { daily: 40, weekly: 200 })
  second.close()
})

test('simultaneous IndexedDB writes complete the same countdown once', async () => {
  const factory = new IDBFactory()
  const first = await openStudyDB(factory)
  const second = await openStudyDB(factory)
  const now = Date.UTC(2026, 11, 2)
  await writeData(first, (previous) => ({ ...previous, timer: newTimer('focus', 1, null, now, 'test') }))
  await Promise.all([first, second].map((db) => writeData(db, (previous) => finishTimer(previous, now + MINUTE, 'test'))))
  assert.equal((await readData(second)).history.length, 1)
  first.close()
  second.close()
})

test('aborted writes preserve the previous profile and confirmed replacement is atomic', async () => {
  const db = await openStudyDB(new IDBFactory())
  await writeData(db, (data) => ({ ...data, goals: { daily: 30, weekly: 90 } }))
  await assert.rejects(writeData(db, () => { throw new Error('Invalid input') }), /Invalid input/)
  assert.equal((await readData(db)).goals.daily, 30)
  await writeData(db, emptyData, { replace: true })
  assert.deepEqual(await readData(db), emptyData())
  db.close()
})

test('unavailable browser storage rejects gracefully', async () => {
  await assert.rejects(openStudyDB(null), /unavailable/)
})
