import { useCallback, useEffect, useRef, useState } from 'react'
import { emptyData } from './model.js'
import { openStudyDB, readData, writeData } from './storage.js'

export function useProfile() {
  const [data, setData] = useState(emptyData)
  const [status, setStatus] = useState('loading')
  const live = useRef({ data, db: null, channel: null, status: 'loading' }).current

  useEffect(() => {
    let active = true
    const publish = (next) => {
      live.data = next
      setData(next)
    }
    const set = (value) => {
      live.status = value
      setStatus(value)
    }
    const refresh = async () => {
      try {
        const next = await readData(live.db)
        if (active) {
          publish(next)
          set('ready')
        }
      } catch {
        if (active) set('invalid')
      }
    }
    openStudyDB().then(async (db) => {
      if (!active) {
        db.close()
        return
      }
      live.db = db
      await refresh()
      if (active && 'BroadcastChannel' in window) {
        live.channel = new BroadcastChannel('studyflow-updates')
        live.channel.onmessage = refresh
      }
    }).catch(() => { if (active) set('temporary') })
    return () => {
      active = false
      live.channel?.close()
      live.db?.close()
    }
  }, [live])

  const save = useCallback(async (update, options) => {
    if (live.status === 'loading') throw new Error('StudyFlow is still loading your data.')
    if (live.status === 'invalid' && !options?.replace) throw new Error('Restore a backup or clear unreadable data in Data settings.')
    const next = live.db ? await writeData(live.db, update, options) : update(live.data)
    live.data = next
    setData(next)
    if (live.db && live.status === 'invalid') {
      live.status = 'ready'
      setStatus('ready')
    }
    live.channel?.postMessage('changed')
    return next
  }, [live])
  return { data, status, save }
}
