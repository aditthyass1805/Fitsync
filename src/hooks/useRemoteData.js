import { useCallback, useEffect, useState } from 'react'

export function useRemoteData(loader, initialData) {
  const [data, setData] = useState(initialData)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  const reload = useCallback(async (showLoading = false) => {
    if (showLoading) setLoading(true)
    setError(null)
    try {
      const result = await loader()
      setData(result)
      return result
    } catch (loadError) {
      setError(loadError)
      return null
    } finally {
      setLoading(false)
    }
  }, [loader])

  useEffect(() => {
    let active = true
    setLoading(true)
    setError(null)
    loader().then(result => {
      if (active) setData(result)
    }).catch(loadError => {
      if (active) setError(loadError)
    }).finally(() => {
      if (active) setLoading(false)
    })
    return () => { active = false }
  }, [loader])

  return { data, setData, loading, error, reload }
}
