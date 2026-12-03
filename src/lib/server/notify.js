// Optional email alert to the admin when a new application is submitted (uses Resend: https://resend.com).
// Needs RESEND_API_KEY and NOTIFY_EMAIL in Vercel. Without them this does nothing, and it never blocks a submission.
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

export async function notifyNewApplication({ number, title, name, kind }) {
	const key = process.env.RESEND_API_KEY;
	const to = (process.env.NOTIFY_EMAIL || '').split(',').map((x) => x.trim()).filter(Boolean);
	if (!key || !to.length) return;
	const what = kind === 'quiz' ? 'quiz attempt' : kind === 'survey' ? 'response' : 'application';
	try {
		await Promise.race([
			fetch('https://api.resend.com/emails', {
				method: 'POST',
				headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' },
				body: JSON.stringify({
					from: process.env.NOTIFY_FROM || 'Elite Registration Hub <onboarding@resend.dev>',
					to,
					subject: `New ${what}: ${number}`,
					html: `<p>A new ${what} was submitted.</p><p><b>${esc(number)}</b><br>${esc(title)}${name ? `<br>${esc(name)}` : ''}</p><p><a href="https://elite-registration-hub.vercel.app/admin/applications">Open applications</a></p>`
				})
			}),
			new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), 4000))
		]);
	} catch {
		/* a failed email must never affect the student's submission */
	}
}
