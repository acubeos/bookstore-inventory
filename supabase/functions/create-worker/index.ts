// Creates a worker login (Auth user + profiles row) using the service-role key.
// Only a caller whose profiles.role = 'manager' may use this.
// Deploy: supabase functions deploy create-worker
// SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY are injected automatically.
import { createClient } from "jsr:@supabase/supabase-js@2"

const cors = {
	"Access-Control-Allow-Origin": "*",
	"Access-Control-Allow-Headers":
		"authorization, x-client-info, apikey, content-type",
}

const json = (body: unknown, status = 200) =>
	new Response(JSON.stringify(body), {
		status,
		headers: { ...cors, "Content-Type": "application/json" },
	})

Deno.serve(async (req) => {
	if (req.method === "OPTIONS") return new Response("ok", { headers: cors })
	if (req.method !== "POST") return json({ error: "Method not allowed" }, 405)

	const authHeader = req.headers.get("Authorization") ?? ""
	const url = Deno.env.get("SUPABASE_URL")!
	const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!

	// Verify the caller is a manager
	const callerClient = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, {
		global: { headers: { Authorization: authHeader } },
	})
	const {
		data: { user: caller },
	} = await callerClient.auth.getUser()
	if (!caller) return json({ error: "Not signed in" }, 401)

	const admin = createClient(url, serviceKey, {
		auth: { autoRefreshToken: false, persistSession: false },
	})
	const { data: callerProfile } = await admin
		.from("profiles")
		.select("role")
		.eq("user_id", caller.id)
		.single()
	if (callerProfile?.role !== "manager")
		return json({ error: "Manager only" }, 403)

	const body = await req.json().catch(() => ({}))
const { action = "create", name, email, password, user_id } = body

// Reset a worker's password.
if (action === "password") {
if (!user_id) return json({ error: "user_id is required" }, 400)
if (!password || password.length < 6)
return json({ error: "Password must be 6+ characters" }, 400)
const { data: target } = await admin
.from("profiles")
.select("role")
.eq("user_id", user_id)
.single()
if (!target) return json({ error: "Worker not found" }, 404)
if (target.role === "manager")
return json({ error: "Managers cannot be changed here" }, 403)
const { error: pwError } = await admin.auth.admin.updateUserById(user_id, {
password,
})
if (pwError) return json({ error: pwError.message }, 400)
return json({ ok: true })
}
	if (!name?.trim() || !email?.trim() || !password || password.length < 6) {
		return json(
			{ error: "Name, email and a password of 6+ characters are required" },
			400,
		)
	}

	const { data: created, error } = await admin.auth.admin.createUser({
		email: email.trim().toLowerCase(),
		password,
		email_confirm: true,
	})
	if (error || !created.user)
		return json({ error: error?.message ?? "Could not create user" }, 400)

	const { error: profileError } = await admin.from("profiles").insert({
		user_id: created.user.id,
		name: name.trim(),
		role: "worker",
	})
	if (profileError) {
		await admin.auth.admin.deleteUser(created.user.id) // roll back the orphan login
		return json({ error: profileError.message }, 400)
	}

	return json({ ok: true, user_id: created.user.id })
})
