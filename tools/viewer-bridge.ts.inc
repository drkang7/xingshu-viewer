// Imported into xian-web's App() at build time. No bearer, role names, game
// objects or commands cross the boundary. Navigation never submits an action.
  const host = document.querySelector<HTMLMetaElement>('meta[name="spectator"]')?.content || ''
  const [visibleInViewer, setVisibleInViewer] = useState(true)
  const onTop = stack.length > 0
  const busyHere = game.sending || game.busy.size > 0 || game.connecting
  const tell = (type:string) => {
    if (host && window.parent !== window)
      window.parent.postMessage({type, page, demo:r.demo, busy:busyHere, modal:onTop}, host)
  }
  useEffect(() => {
    if (!host || window.parent === window) return
    const navigate = (e:MessageEvent) => {
      if (e.origin !== host || e.source !== window.parent || e.data?.type !== 'viewer:display') return
      const {active, target} = e.data
      if (typeof active !== 'boolean') return
      document.documentElement.toggleAttribute('data-suspended', !active)
      setVisibleInViewer(active)
      if (!active || !target) return
      if (onTop || busyHere) {
        notify(onTop ? '请先处理或关闭当前窗口，草稿已保留。' : '正在等候回执。')
        return
      }
      if (typeof target !== 'string') return
      if (Object.hasOwn(screens, target)) {
        if (page !== target) go(target as Page)
      } else if (['login','menu','roles','bestiary','settings','wards','resources','world','scene'].includes(target)) {
        open(target as Layer['kind'])
      }
    }
    const leave = (e:KeyboardEvent) => {
      if (e.key !== 'Escape' || onTop || e.defaultPrevented || e.isComposing) return
      if ((e.target as HTMLElement)?.closest('input,textarea,select,[contenteditable=true]')) return
      tell('yunyou:back')
    }
    window.addEventListener('message', navigate)
    window.addEventListener('keydown', leave)
    return () => {
      window.removeEventListener('message', navigate)
      window.removeEventListener('keydown', leave)
    }
  })
  useEffect(() => { tell('yunyou:ready') }, [])
  useEffect(() => { tell('yunyou:state') }, [r.demo, page, onTop, busyHere])
