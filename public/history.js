// Newest first. Each record contains [expression, unrounded result, time in ms].
const key = 'summa-history'
const maxEntries = 100
const lifetime = 30 * 24 * 60 * 60 * 1000
const clockSkew = 60 * 1000

function decode(raw, now) {
  let entries
  try {
    entries = JSON.parse(raw)
  } catch {
    return []
  }
  if (!Array.isArray(entries)) return []
  return entries
    .filter(
      (item) =>
        Array.isArray(item) &&
        item.length === 3 &&
        typeof item[0] === 'string' &&
        item[0].length > 0 &&
        item[0].length <= 512 &&
        Number.isFinite(item[1]) &&
        Number.isSafeInteger(item[2]) &&
        item[2] <= now + clockSkew &&
        item[2] > now - lifetime,
    )
    .slice(0, maxEntries)
}

export function createHistory(onChange) {
  let entries = []
  let memoryOnly = false
  let timer

  function store() {
    try {
      if (entries.length) localStorage.setItem(key, JSON.stringify(entries))
      else localStorage.removeItem(key)
      memoryOnly = false
    } catch {
      // Keep the current window usable with blocked storage or a full quota.
      memoryOnly = true
    }
  }

  function scheduleExpiry() {
    clearTimeout(timer)
    if (!entries.length) return
    const oldest = Math.min(...entries.map((entry) => entry[2]))
    // Thirty days exceeds the maximum delay for a single browser timer.
    timer = setTimeout(sync, Math.min(oldest + lifetime - Date.now(), 2 ** 31 - 1))
  }

  function read() {
    let raw
    try {
      if (!memoryOnly) raw = localStorage.getItem(key)
    } catch {
      memoryOnly = true
    }
    const now = Date.now()
    if (memoryOnly) {
      entries = entries.filter((entry) => entry[2] > now - lifetime)
    } else {
      entries = decode(raw, now)
      if (raw !== null && raw !== JSON.stringify(entries)) store()
    }
    scheduleExpiry()
    return entries
  }

  function sync() {
    const before = JSON.stringify(entries)
    if (JSON.stringify(read()) !== before) onChange()
  }

  window.addEventListener('storage', (event) => {
    if (event.key === key || event.key === null) {
      memoryOnly = false
      sync()
    }
  })
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) sync()
  })
  read()

  return {
    read,
    add(expression, result) {
      // Refresh first so a pop-out window sees entries from the main window.
      read()
      entries.unshift([expression, result, Date.now()])
      entries.length = Math.min(entries.length, maxEntries)
      store()
      scheduleExpiry()
    },
    clear() {
      entries = []
      clearTimeout(timer)
      store()
    },
  }
}
