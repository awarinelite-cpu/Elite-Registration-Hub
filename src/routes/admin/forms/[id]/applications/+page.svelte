<script>
	import { onMount } from 'svelte';
	import BackButton from '$lib/BackButton.svelte';
	import { page } from '$app/state';
	import { collection, deleteDoc, doc, getDoc, getDocs, query, updateDoc, where } from 'firebase/firestore';
	import { auth, firestore } from '$lib/firebase.js';
	import { STATUSES, studentName, joinArray, migrateFormFields, buildDetailItems, isRegistration, scoreForm } from '$lib/forms.js';
	import ApplicationView from '$lib/ApplicationView.svelte';
	import { downloadCsv } from '$lib/csv.js';
	import { downloadXlsx } from '$lib/xlsx.js';
	import { stamp } from '$lib/dateFmt.js';
	import { downloadUrl } from '$lib/cloudinary.js';

	const formId = page.params.id;
	let form = $state(null);
	let apps = $state([]);
	let loading = $state(true);
	let search = $state(page.url.searchParams.get('q') || '');
	let statusFilter = $state('all');
	let selected = $state(null);
	let showEdits = $state(false);
	let error = $state('');

	onMount(async () => {
		const fs = await getDoc(doc(firestore, 'forms', formId));
		if (!fs.exists()) {
			error = 'Form not found.';
			loading = false;
			return;
		}
		const d = fs.data();
		form = { id: fs.id, ...d, fields: migrateFormFields(d.fields, { keepLegacy: true, uploads: isRegistration(d), softcopy: d.softcopy }) };
		const snap = await getDocs(query(collection(firestore, 'applications'), where('formId', '==', formId)));
		apps = snap.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => b.submittedAt - a.submittedAt);
		loading = false;
	});

	const display = (f, a) => {
		const v = a.data?.[f.id];
		if (v == null) return '';
		if (Array.isArray(v)) return joinArray(v, '; ');
		if (typeof v === 'object') return v.name;
		return v;
	};
	const nameOf = (a) => studentName(form, a);

	const filtered = $derived.by(() => {
		const q = search.trim().toLowerCase();
		return apps.filter((a) => {
			if (statusFilter !== 'all' && a.status !== statusFilter) return false;
			if (!q) return true;
			return a.applicationNumber.toLowerCase().includes(q) || form.fields.some((f) => String(display(f, a)).toLowerCase().includes(q));
		})
			// applications marked "done" sink below the rest (the sort is stable, so each group keeps its newest-first order)
			.sort((x, y) => (x.status === 'done') - (y.status === 'done'));
	});

	async function setStatus(a, status) {
		await updateDoc(doc(firestore, 'applications', a.id), { status });
		a.status = status;
	}

	async function remove(a) {
		if (!confirm(`Delete ${a.applicationNumber}? This cannot be undone.`)) return;
		await deleteDoc(doc(firestore, 'applications', a.id));
		apps = apps.filter((x) => x.id !== a.id);
		selected = null;
	}

	function exportRows() {
		const head = ['Application No.', 'Status', 'Submitted', 'Last updated', ...(form.kind === 'quiz' ? ['Score', 'Out of', 'Percent', 'Answered', 'Mode'] : []), ...form.fields.map((f) => f.label)];
		const rows = filtered.map((a) => [
			a.applicationNumber,
			a.status,
			new Date(a.submittedAt).toISOString(),
			new Date(a.updatedAt || a.submittedAt).toISOString(),
			...(form.kind === 'quiz' ? [a.result?.score ?? '', a.result?.total ?? '', a.result?.pct ?? '', a.result ? `${a.result.answered ?? ''}/${a.result.questions ?? ''}` : '', a.mode ?? ''] : []),
			...form.fields.map((f) => display(f, a))
		]);
		return [head, ...rows];
	}
	const exportCsv = () => downloadCsv(`${form.id}-applications.csv`, exportRows());
	const exportXlsx = () => downloadXlsx(`${form.id}-applications.xlsx`, exportRows()).catch(() => alert('Could not create the Excel file.'));

	let copiedId = $state('');

	// Access PIN of the open application (fetched from the server, admin-only)
	let pin = $state(null); // null = loading, '' = not recoverable, else the PIN
	let pinBusy = $state(false);
	let shownFor = '';
	async function pinCall(method, body) {
		const token = await auth.currentUser.getIdToken();
		const res = await fetch(method === 'GET' ? `/api/admin/pin?id=${encodeURIComponent(selected.id)}` : '/api/admin/pin', {
			method,
			headers: { authorization: `Bearer ${token}`, ...(body ? { 'content-type': 'application/json' } : {}) },
			body: body ? JSON.stringify(body) : undefined
		});
		if (!res.ok) throw new Error('failed');
		return (await res.json()).pin || '';
	}
	$effect(() => {
		const id = selected?.id;
		if (!id) { shownFor = ''; return; }
		if (shownFor === id) return;
		shownFor = id;
		pin = null;
		pinCall('GET').then((p) => shownFor === id && (pin = p)).catch(() => shownFor === id && (pin = ''));
	});
	async function resetPin() {
		if (!confirm(`Issue a new PIN for ${selected.applicationNumber}? The old PIN will stop working.`)) return;
		pinBusy = true;
		try { pin = await pinCall('POST', { id: selected.id }); } catch { alert('Could not reset the PIN.'); }
		pinBusy = false;
	}

	const detailItems = $derived.by(() => {
		if (!selected || !form) return [];
		let items = buildDetailItems(form.fields, selected.data);
		if (form.kind !== 'quiz') return items;
		// a practice run that used only some of the questions: hide the ones that were not asked
		if (selected.asked?.length) {
			const out = new Set(form.fields.filter((f) => (Array.isArray(f.correct) ? f.correct.length : f.correct) && !selected.asked.includes(f.id)).map((f) => f.id));
			items = items.filter((it) => !out.has(it.id));
		}
		// mark each question right/wrong and put the score first
		const s = scoreForm(form.fields, selected.data, form.quiz, selected.asked);
		const byId = Object.fromEntries(s.items.map((x) => [x.id, x]));
		const marked = items.map((it) => (byId[it.id] ? { ...it, label: it.label + (byId[it.id].ok ? ' ✓' : byId[it.id].unanswered ? ` ⚠ not answered (correct: ${byId[it.id].answer})` : ` ✗ (correct: ${byId[it.id].answer})`) } : it));
		const head = `${s.score} / ${s.total} (${s.pct}%)${s.passed === true ? ' — Passed' : s.passed === false ? ' — Not passed' : ''}`;
		return [{ id: '_score', label: 'SCORE', v: head, text: head }, ...marked];
	});

	async function copyValue(id, text) {
		try {
			await navigator.clipboard.writeText(text);
		} catch {
			const t = document.createElement('textarea');
			t.value = text;
			t.style.position = 'fixed';
			t.style.opacity = '0';
			document.body.appendChild(t);
			t.select();
			document.execCommand('copy');
			t.remove();
		}
		copiedId = id;
		setTimeout(() => copiedId === id && (copiedId = ''), 1200);
	}

	function appToText(a) {
		const lines = [
			`Application No.: ${a.applicationNumber}`,
			`Status: ${a.status}`,
			`Submitted: ${new Date(a.submittedAt).toLocaleString()}`
		];
		for (const f of form.fields) {
			const v = a.data?.[f.id];
			const text = v == null ? '' : Array.isArray(v) ? joinArray(v) : typeof v === 'object' ? v.name || '' : String(v);
			lines.push(`${f.label}: ${text || '—'}`);
		}
		return lines.join('\n');
	}

	let downloading = $state('');

	// "<student name> <document column>.<ext>", e.g. "Awarin Elite PASSPORT PHOTOGRAPH.jpg"
	function downloadName(file, fieldId) {
		const ext = (String(file.name || '').match(/\.([A-Za-z0-9]{2,5})$/)?.[1] || ({ 'application/pdf': 'pdf', 'image/png': 'png', 'image/webp': 'webp' }[file.type] || 'jpg')).toLowerCase();
		const column = form.fields.find((f) => f.id === fieldId)?.label || 'document';
		const who = (selected && nameOf(selected)) || selected?.applicationNumber || 'application';
		const base = `${who} ${column}`.replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 120);
		return `${base}.${ext}`;
	}
	function saveBlob(blob, name) {
		const url = URL.createObjectURL(blob);
		const a = document.createElement('a');
		a.href = url;
		a.download = name;
		document.body.appendChild(a);
		a.click();
		a.remove();
		setTimeout(() => URL.revokeObjectURL(url), 10000);
	}
	// saves the file straight to the device, named after the student and the document column
	async function downloadFile(file, fieldId) {
		const name = downloadName(file, fieldId);
		downloading = fieldId;
		try {
			if (file.url) {
				// Cloudinary link: fetch it so the saved file gets the exact name above; if the browser blocks that, fall back to a plain download
				try {
					const res = await fetch(file.url);
					if (!res.ok) throw new Error('bad');
					return saveBlob(await res.blob(), name);
				} catch {
					return void window.open(downloadUrl(file.url, name), '_self');
				}
			}
			const token = await auth.currentUser.getIdToken();
			const res = await fetch(`/api/admin/file?path=${encodeURIComponent(file.path)}`, { headers: { authorization: `Bearer ${token}` } });
			if (!res.ok) return alert('Could not download file.');
			saveBlob(await res.blob(), name);
		} finally {
			downloading = '';
		}
	}

	async function openFile(file) {
		if (file.url) return void window.open(file.url, '_blank', 'noopener');
		const token = await auth.currentUser.getIdToken();
		const res = await fetch(`/api/admin/file?path=${encodeURIComponent(file.path)}`, { headers: { authorization: `Bearer ${token}` } });
		if (!res.ok) return alert('Could not load file.');
		window.open(URL.createObjectURL(await res.blob()), '_blank');
	}
</script>

{#if error}
	<p class="text-red-600">{error}</p>
{:else if loading}
	<p class="text-slate-500">Loading…</p>
{:else}
	<div class="mb-4 flex flex-wrap items-center justify-between gap-3">
		<div class="min-w-0">
			<BackButton class="mb-2" />
			<h1 class="break-words text-2xl font-bold">{form.title}</h1>
			<p class="text-sm text-slate-500">{apps.length} applications</p>
			{#if form.createdAt}<p class="text-sm font-medium text-slate-600">Uploaded: {stamp(form.createdAt)}</p>{/if}
		</div>
		<div class="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto">
			<a class="btn-3d-ghost btn-3d-lg" href="/register/{form.id}?new=1">👁 View {form.kind === 'quiz' ? 'quiz' : form.kind === 'survey' ? 'survey' : 'form'}</a>
			{#if form.kind === 'quiz'}<a class="btn-3d btn-3d-lg" href="/admin/forms/{form.id}/results">📄 Result sheet</a>{/if}
			<a class="btn-3d-ghost btn-3d-lg" href="/admin/forms/{form.id}">Manage form</a>
			<button class="btn-3d btn-3d-lg disabled:cursor-not-allowed disabled:opacity-50" onclick={exportCsv} disabled={!filtered.length}>Export CSV ({filtered.length})</button>
			<button class="btn-3d btn-3d-lg disabled:cursor-not-allowed disabled:opacity-50" onclick={exportXlsx} disabled={!filtered.length}>Export Excel ({filtered.length})</button>
		</div>
	</div>

	<div class="mb-3 flex flex-wrap gap-2">
		<input class="input w-full sm:max-w-xs" placeholder="Search number or any field…" bind:value={search} />
		<select class="input w-full sm:max-w-[10rem]" bind:value={statusFilter}>
			<option value="all">All statuses</option>
			{#each STATUSES as s}<option value={s}>{s}</option>{/each}
		</select>
	</div>

	<div class="space-y-4">
		{#each filtered as a (a.id)}
			<div
				class="card card-pill card-tall cursor-pointer space-y-3 {a.status === 'done' ? 'app-done' : ''}"
				role="button"
				tabindex="0"
				onclick={(e) => { if (!e.target.closest('button,select,a')) selected = a; }}
				onkeydown={(e) => { if (e.key === 'Enter' && !e.target.closest('button,select,a')) selected = a; }}
			>
				<div class="flex items-start justify-between gap-2">
					<div class="min-w-0">
						<p class="form-code break-all !mt-0 !text-sm">{a.applicationNumber}</p>
						<p class="form-title mt-1">{nameOf(a) || '—'}{#if a.status === 'done'} ✅✅{/if}{#if a.result} <span class="ml-1 rounded bg-teal-100 px-1.5 py-0.5 text-sm text-teal-800">{a.result.score}/{a.result.total}</span>{/if}</p>
						<p class="form-meta text-xs">{new Date(a.submittedAt).toLocaleDateString()}</p>
					</div>
					<button
						type="button"
						class="shrink-0 rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-teal-700"
						aria-label="Copy everything in this application"
						title="Copy all"
						onclick={() => copyValue('row-' + a.id, appToText(a))}
					>
						{#if copiedId === 'row-' + a.id}
							<svg class="h-4 w-4 text-teal-700" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M5 13l4 4L19 7" stroke-linecap="round" stroke-linejoin="round" /></svg>
						{:else}
							<svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="9" width="11" height="11" rx="2" /><path d="M5 15V6a2 2 0 0 1 2-2h9" stroke-linecap="round" /></svg>
						{/if}
					</button>
				</div>
				<div class="flex items-center justify-between gap-2">
					<select class="input !w-auto !py-1" value={a.status} onchange={(e) => setStatus(a, e.currentTarget.value)}>
						{#each STATUSES as s}<option value={s}>{s}</option>{/each}
					</select>
					<button class="btn-3d-ghost btn-3d-lg" onclick={() => (selected = a)}>View</button>
				</div>
			</div>
		{:else}
			<p class="text-slate-500">No applications found.</p>
		{/each}
	</div>
{/if}

{#if selected}
	<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
	<div
		class="fixed inset-0 z-50 grid place-items-center bg-black/50 p-3 md:p-8"
		role="dialog"
		aria-modal="true"
		onclick={(e) => { if (e.target === e.currentTarget) { selected = null; showEdits = false; } }}
	>
		<div class="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl md:max-w-5xl md:p-10">
			<div class="mb-5 flex items-start justify-between gap-3 border-b border-slate-200 pb-4 md:mb-8 md:pb-6">
				<div>
					<h2 class="font-mono text-xl font-bold text-slate-900 md:text-4xl">{selected.applicationNumber}</h2>
					{#if nameOf(selected)}<p class="mt-1 text-base font-semibold text-slate-800 md:mt-2 md:text-2xl">{nameOf(selected)}</p>{/if}
					<p class="mt-1 text-sm text-slate-600 md:text-lg">Submitted {new Date(selected.submittedAt).toLocaleString()}</p>
					{#if selected.edits?.length}
						<button class="mt-1 text-left text-sm font-medium text-teal-700 underline md:text-lg" onclick={() => (showEdits = true)}>
							Re-edited {selected.edits.length} time{selected.edits.length > 1 ? 's' : ''} · last {new Date(selected.edits[selected.edits.length - 1].at).toLocaleString()}
						</button>
					{:else}
						<p class="mt-1 text-sm text-slate-400 md:text-lg">Not re-edited</p>
					{/if}
				</div>
				<div class="flex items-center gap-1">
					<button
						type="button"
						class="shrink-0 rounded-md p-1.5 md:p-2.5 text-slate-400 hover:bg-slate-100 hover:text-teal-700"
						aria-label="Copy everything in this row"
						title="Copy all"
						onclick={() => copyValue('modal-' + selected.id, appToText(selected))}
					>
						{#if copiedId === 'modal-' + selected.id}
							<svg class="h-5 w-5 md:h-7 md:w-7 text-teal-700" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M5 13l4 4L19 7" stroke-linecap="round" stroke-linejoin="round" /></svg>
						{:else}
							<svg class="h-5 w-5 md:h-7 md:w-7" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="9" width="11" height="11" rx="2" /><path d="M5 15V6a2 2 0 0 1 2-2h9" stroke-linecap="round" /></svg>
						{/if}
					</button>
					<button class="btn-3d-ghost btn-3d-lg md:!px-6 md:!py-3 md:!text-lg" onclick={() => { selected = null; showEdits = false; }}>Close</button>
				</div>
			</div>
			<div class="mb-4 rounded-xl border border-amber-300 bg-amber-50 p-3 md:mb-6 md:p-5">
				<div class="text-sm font-semibold uppercase tracking-wide text-slate-600 md:text-base">Student login (to resend if forgotten)</div>
				<div class="mt-2 flex items-center justify-between gap-2 rounded-lg bg-white/70 px-3 py-2">
					<div class="min-w-0"><div class="text-xs font-semibold uppercase tracking-wide text-slate-500">Application number</div><div class="break-all font-mono text-lg font-semibold text-slate-900 md:text-2xl">{selected.applicationNumber}</div></div>
					<button type="button" class="shrink-0 rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-teal-700 md:p-2.5" aria-label="Copy application number" onclick={() => copyValue('lg-n', selected.applicationNumber)}>{copiedId === 'lg-n' ? '✓' : '⧉'}</button>
				</div>
				<div class="mt-2 flex items-center justify-between gap-2 rounded-lg bg-white/70 px-3 py-2">
					<div class="min-w-0">
						<div class="text-xs font-semibold uppercase tracking-wide text-slate-500">Access PIN</div>
						{#if pin === null}<div class="text-slate-500">Loading…</div>
						{:else if pin}<div class="font-mono text-lg font-semibold text-slate-900 md:text-2xl">{pin}</div>
						{:else}<div class="text-sm text-slate-600">Not stored for this older application.</div>{/if}
					</div>
					{#if pin}<button type="button" class="shrink-0 rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-teal-700 md:p-2.5" aria-label="Copy PIN" onclick={() => copyValue('lg-p', pin)}>{copiedId === 'lg-p' ? '✓' : '⧉'}</button>{/if}
				</div>
				<div class="mt-2 flex flex-wrap gap-2">
					{#if pin}<button type="button" class="btn-3d-ghost" onclick={() => copyValue('lg-b', `Application Number: ${selected.applicationNumber}\nAccess PIN: ${pin}`)}>{copiedId === 'lg-b' ? 'Copied ✓' : 'Copy number + PIN'}</button>{/if}
					{#if pin !== null}<button type="button" class="btn-3d-ghost" disabled={pinBusy} onclick={resetPin}>{pin ? 'Reset PIN' : 'Generate new PIN'}</button>{/if}
				</div>
			</div>
			<ApplicationView items={detailItems} {openFile} {downloadFile} {downloading} />
			<div class="mt-6 flex justify-between md:mt-10">
				<button class="btn-danger md:!px-6 md:!py-3 md:!text-lg" onclick={() => remove(selected)}>Delete</button>
			</div>
		</div>
	</div>
{/if}

{#if selected && showEdits}
	<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
	<div
		class="fixed inset-0 z-[60] grid place-items-center bg-black/40 p-4"
		role="dialog"
		aria-modal="true"
		onclick={(e) => { if (e.target === e.currentTarget) showEdits = false; }}
	>
		<div class="max-h-[80vh] w-full max-w-sm overflow-y-auto rounded-2xl bg-white p-4 shadow-2xl md:max-w-xl md:p-6">
			<div class="mb-3 flex items-center justify-between gap-2">
				<h3 class="font-bold md:text-xl">Edit history</h3>
				<button class="btn-3d-ghost" onclick={() => (showEdits = false)}>Close</button>
			</div>
			<div class="space-y-4">
				{#each [...selected.edits].reverse() as e}
					<div class="rounded-xl border border-slate-200 bg-slate-50 p-3">
						<p class="text-sm font-semibold text-teal-800 md:text-base">{new Date(e.at).toLocaleString()}</p>
						<ul class="mt-2 space-y-2 text-sm md:text-base">
							{#each e.changes as c}
								<li>
									<div class="font-semibold uppercase text-slate-600">{c.label}</div>
									<div class="break-words text-red-700 line-through">{c.from}</div>
									<div class="break-words text-green-800">{c.to}</div>
								</li>
							{/each}
						</ul>
					</div>
				{/each}
			</div>
		</div>
	</div>
{/if}
