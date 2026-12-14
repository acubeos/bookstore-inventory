import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../auth/AuthContext'
import { SkeletonList } from '../components/Skeleton'

const inputCls = 'w-full border rounded-xl p-3 bg-white'

export default function Team() {
const { isManager } = useAuth()
const [team, setTeam] = useState([])
const [loading, setLoading] = useState(true)
const [showForm, setShowForm] = useState(false)
const [name, setName] = useState('')
const [email, setEmail] = useState('')
const [password, setPassword] = useState('')
const [busy, setBusy] = useState(false)
const [msg, setMsg] = useState('')
const [err, setErr] = useState('')

const load = useCallback(async () => {
const { data } = await supabase.from('profiles').select('*').order('name')
if (data) setTeam(data)
setLoading(false)
}, [])

useEffect(() => { load() }, [load])

const createWorker = async (e) => {
e.preventDefault()
setBusy(true); setMsg(''); setErr('')
const { data, error } = await supabase.functions.invoke('create-worker', {
body: { name, email, password },
})
setBusy(false)
if (error) {
let detail = error.message
try { detail = (await error.context?.json())?.error || detail } catch { /* keep default */ }
setErr(detail)
return
}
setMsg(`${name.trim()} can now sign in as a worker.`)
setName(''); setEmail(''); setPassword('')
setShowForm(false)
load()
}

if (!isManager) {
return (
<div className="space-y-3">
<h1 className="text-lg font-bold">Team</h1>
<p className="text-sm text-slate-500">Only the manager can add workers.</p>
</div>
)
}

return (
<div className="space-y-3">
<div className="flex items-center justify-between">
<h1 className="text-lg font-bold">Team</h1>
<button onClick={() => { setShowForm(true); setErr(''); setMsg('') }}
className="bg-[#1e3a5f] text-white text-sm font-semibold rounded-xl px-4 py-2">
+ Add worker
</button>
</div>

{msg && <p className="text-sm bg-green-100 text-green-800 rounded-xl px-3 py-2">{msg}</p>}
{err && <p className="text-sm text-red-600">{err}</p>}

{loading ? (
<SkeletonList rows={3} lines={1} />
) : (
<div className="grid gap-2 lg:grid-cols-2 xl:grid-cols-3">
{team.map((p) => (
<div key={p.user_id} className="bg-white rounded-2xl p-3 shadow flex items-center justify-between">
<div className="min-w-0">
<p className="font-semibold truncate">{p.name}</p>
<p className="text-xs text-slate-500">{new Date(p.created_at).toLocaleDateString()}</p>
</div>
<span className={`text-xs font-semibold px-2 py-0.5 rounded-full shrink-0 ${p.role === 'manager' ? 'bg-[#1e3a5f] text-white' : 'bg-slate-100 text-slate-600'}`}>
{p.role}
</span>
</div>
))}
{team.length === 0 && <p className="text-sm text-slate-500 text-center py-6">No team members yet.</p>}
</div>
)}

{showForm && (
<div className="sheet-backdrop" onClick={() => setShowForm(false)}>
<form onSubmit={createWorker} onClick={(e) => e.stopPropagation()} className="sheet-panel">
<h2 className="font-bold">Add worker</h2>
<p className="text-xs text-slate-500">They can sign in immediately with this email and password.</p>
<input className={inputCls} placeholder="Full name *" required value={name} onChange={(e) => setName(e.target.value)} />
<input className={inputCls} placeholder="Email *" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
<input className={inputCls} placeholder="Temporary password (6+ chars) *" type="password" required minLength={6}
value={password} onChange={(e) => setPassword(e.target.value)} />
<div className="sheet-actions">
<button type="submit" disabled={busy}
className="w-full bg-[#1e3a5f] text-white rounded-xl p-3 font-semibold disabled:opacity-40">
{busy ? 'Creating…' : 'Create worker login'}
</button>
</div>
</form>
</div>
)}
</div>
)
}
