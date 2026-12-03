<script>
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { collection, getCountFromServer, getDocs, query, where } from 'firebase/firestore';
	import { firestore } from '$lib/firebase.js';
	import { appSearchText, closedReason, studentName } from '$lib/forms.js';
	import { loadForms, loadAllApplications, adminFetch, session } from '$lib/adminSession.svelte.js';
	import { QUIZ_SAMPLE, handoff, noteHandoff, downloadQuizTemplate, titleFromFile } from '$lib/quizImport.js';
	import { docxToNoteText } from '$lib/docxImport.js';

	// "Upload CSV file" pop-up: pick a quiz CSV (or the example), then continue to the quiz preview
	let showCsv = $state(false);
	let csvFile = $state(null);
	let csvBusy = $state(false);
	const closeCsv = () => { showCsv = false; csvFile = null; };
	async function previewCsv() {
		if (!csvFile) return;
		csvBusy = true;
		handoff.text = await csvFile.text();
		handoff.fileTitle = titleFromFile(csvFile.name);
		csvBusy = false;
		goto('/admin/forms/import-quiz');
	}
	function useExample() {
		handoff.text = 'Sample Quiz\n\n' + QUIZ_SAMPLE;
		handoff.fileTitle = '';
		goto('/admin/forms/import-quiz');
	}

	// "Upload Word file": read a .docx here, then open the note editor with it ready to preview
	let docBusy = $state(false);
	let docError = $state('');
	async function onWordFile(e) {
		const input = e.currentTarget;
		const file = input.files?.[0];
		input.value = '';
		if (!file) return;
		docError = '';
		docBusy = true;
		try {
			noteHandoff.text = await docxToNoteText(file);
			noteHandoff.fileTitle = titleFromFile(file.name);
			await goto('/admin/notes/new');
		} catch (err) {
			docError = err.message || 'Could not read that Word document.';
		}
		docBusy = false;
	}

	let forms = $state([]);
	let loading = $state(true);
	let formSearch = $state('');
	let allApps = $state(null);
	let loadingApps = $state(false);
	const formOf = (id) => forms.find((f) => f.id === id);
	const nameOfApp = (a) => studentName(formOf(a.formId), a);

	$effect(() => {
		if (formSearch.trim() && allApps === null && !loadingApps) {
			loadingApps = true;
			loadAllApplications(forms)
				.then((list) => (allApps = list))
				.catch(() => (allApps = []))
				.finally(() => (loadingApps = false));
		}
	});

	const matchedApps = $derived.by(() => {
		const q = formSearch.trim().toLowerCase();
		if (!q || !allApps) return [];
		return allApps.filter((a) => appSearchText(formOf(a.formId), a).includes(q)).slice(0, 30);
	});

	const shownForms = $derived.by(() => {
		const q = formSearch.trim().toLowerCase();
		return q ? forms.filter((f) => (f.title || '').toLowerCase().includes(q) || String(f.id).toLowerCase().includes(q)) : forms;
	});

	// one folder per form type, chosen when the form was created
	const FOLDERS = [
		{ kind: 'quiz', title: 'MCQ/Quiz forms', sub: 'Multiple choice quizzes and assessments', icon: 'list', tone: '#f26a0f', img: '/img/pen.png' },
		{ kind: 'survey', title: 'Questionnaires', sub: 'Feedback, surveys and evaluations', icon: 'flower', tone: '#e06a76' },
		{ kind: 'registration', title: 'Registration forms', sub: 'Event, membership and sign-ups', icon: 'userPlus', tone: '#0b6b2f' }
	];
	const ICONS = {
		doc: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/><path d="M9 13h6M9 17h4"/>',
		docPlus: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/><path d="M12 11.5v6M9 14.5h6"/>',
		users: '<circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.3 2.7-5.5 6-5.5s6 2.2 6 5.5"/><circle cx="17.5" cy="9" r="2.4"/><path d="M17 14.6c2.4.2 4 1.9 4 4.4"/>',
		toggle: '<rect x="3" y="4" width="18" height="7" rx="3.5"/><rect x="3" y="13" width="18" height="7" rx="3.5"/><circle cx="7" cy="7.5" r="1.5" fill="currentColor"/><circle cx="17" cy="16.5" r="1.5" fill="currentColor"/>',
		cloudUp: '<path d="M7 18a4.5 4.5 0 0 1-.5-9A6 6 0 0 1 18 9.5a4 4 0 0 1-.5 8.5H16"/><path d="M12 12v8M9 15l3-3 3 3"/>',
		clipboard: '<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V3h6v1"/><path d="M8.5 11l1.5 1.5L12.5 10M8.5 16.5l1.5 1.5 2.5-2.5M14.5 11.5H16M14.5 17H16"/>',
		pencilDoc: '<path d="M13 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6"/><path d="M13 3v5h5"/><path d="M20 4.5l-6 6-2.5.6.6-2.5 6-6z"/>',
		wordDoc: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/><path d="M9 13h6M9 17h6"/>',
		list: '<rect x="3.5" y="4" width="17" height="16" rx="2.5"/><path d="M8 9h9M8 15h9"/><circle cx="6" cy="9" r=".6" fill="currentColor"/><circle cx="6" cy="15" r=".6" fill="currentColor"/>',
		flower: '<path d="M12 21v-7"/><path d="M12 14c-3.4 0-5.5-2.3-5.5-5.5 3.2 0 5.5 2.1 5.5 5.5zM12 14c3.4 0 5.5-2.3 5.5-5.5-3.2 0-5.5 2.1-5.5 5.5z"/><path d="M12 14c-1.8-1.3-2.4-3.9-.9-7 .5-1 .9-1.7.9-2 0 .3.4 1 .9 2 1.5 3.1.9 5.7-.9 7z"/>',
		userPlus: '<circle cx="10" cy="8" r="3.5"/><path d="M3 20c0-3.5 3-6 7-6"/><path d="M18 14v6M15 17h6"/>',
		note: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/><path d="M9 13h6M9 17h4"/>',
		search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>',
		chevron: '<path d="M9 6l6 6-6 6"/>',
		hourglass: '<path d="M7 3h10M7 21h10"/><path d="M8 3c0 4 2 5 4 7-2 2-4 3-4 7M16 3c0 4-2 5-4 7 2 2 4 3 4 7"/>',
		x: '<path d="M6 6l12 12M18 6L6 18"/>',
		clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
		arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
		plusCircle: '<circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/>',
		trend: '<path d="M3 17l6-6 4 4 8-8"/><path d="M15 7h6v6"/>',
		lock: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
		bolt: '<path d="M13 2L4.5 13.5H11L10 22l8.5-11.5H12z" fill="currentColor"/>',
		layers: '<path d="M12 3l9 5-9 5-9-5z"/><path d="M3 12.5l9 5 9-5"/><path d="M3 17l9 5 9-5"/>',
		dot: '<circle cx="12" cy="12" r="6" fill="currentColor" stroke="none"/>'
	};
	const kindOf = (f) => (f.kind === 'quiz' || f.kind === 'survey' ? f.kind : 'registration');
	const allIn = (k) => forms.filter((f) => kindOf(f) === k).length;

	const total = $derived(forms.reduce((n, f) => n + (f.counter || 0), 0));
	const activeCount = $derived(forms.filter((f) => !closedReason(f)).length);
	const titleOf = (id) => forms.find((f) => f.id === id)?.title ?? id;

	let showAllActions = $state(false);
	let showAllCols = $state(false);
	const who = $derived(session.name || 'Elite User');
	let notes = $state([]);
	let noteCount = $state(null);
	let trend = $state(null); // applications this month vs last month

	async function loadTrend() {
		if (session.role === 'sub') return; // sub-admins only see their own forms; skip the account-wide trend
		const now = new Date();
		const start = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
		const prev = new Date(now.getFullYear(), now.getMonth() - 1, 1).getTime();
		const apps = collection(firestore, 'applications');
		try {
			const [cur, last] = await Promise.all([
				getCountFromServer(query(apps, where('submittedAt', '>=', start))),
				getCountFromServer(query(apps, where('submittedAt', '>=', prev), where('submittedAt', '<', start)))
			]);
			trend = { cur: cur.data().count, last: last.data().count };
		} catch {
			/* keep the plain sub-label */
		}
	}
	const trendText = $derived.by(() => {
		if (!trend) return 'All applications';
		if (trend.last > 0) {
			const pct = Math.round(((trend.cur - trend.last) / trend.last) * 100);
			return `${pct >= 0 ? '↑' : '↓'} ${Math.abs(pct)}% this month`;
		}
		return trend.cur > 0 ? `↑ ${trend.cur} this month` : 'None this month';
	});
	const trendDown = $derived(!!trend && trend.last > 0 && trend.cur < trend.last);

	onMount(async () => {
		adminFetch('/api/admin/notes').then((r) => { notes = r.notes; noteCount = r.notes.length; }).catch(() => {});
		loadTrend();
		forms = await loadForms();
		loading = false;
		loadRecent();
	});

	const shownNotes = $derived.by(() => {
		const q = formSearch.trim().toLowerCase();
		return q ? notes.filter((n) => (n.title || '').toLowerCase().includes(q)).slice(0, 20) : [];
	});


	// ---- Elite design extras: greeting + recent activity feed ----
	import { limit, orderBy } from 'firebase/firestore';
	import Logo from '$lib/Logo.svelte';
	const hr = new Date().getHours();
	const greeting = hr < 12 ? 'Good Morning' : hr < 17 ? 'Good Afternoon' : 'Good Evening';
	let recent = $state([]);
	let recentLoading = $state(true);
	const day = (ms) => new Date(ms).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
	const clock = (ms) => new Date(ms).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
	function look(status) {
		if (status === 'rejected') return { title: 'Application Rejected', icon: 'x', tone: 'red', badge: 'Rejected' };
		if (status === 'approved' || status === 'done') return { title: 'Application Approved', icon: 'doc', tone: 'gold', badge: 'Completed' };
		if (status === 'reviewed') return { title: 'Under Review', icon: 'hourglass', tone: 'slate', badge: 'In Progress' };
		return { title: 'Application Submitted', icon: 'doc', tone: 'green', badge: 'Completed' };
	}
	async function loadRecent() {
		try {
			if (session.role === 'sub') recent = (await loadAllApplications(forms)).slice(0, 6);
			else recent = (await getDocs(query(collection(firestore, 'applications'), orderBy('submittedAt', 'desc'), limit(6)))).docs.map((d) => ({ id: d.id, ...d.data() }));
			session.pending = recent.filter((a) => a.status === 'submitted' || a.status === 'reviewed').length;
		} catch {}
		recentLoading = false;
	}
</script>

{#snippet ic(name)}
	<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">{@html ICONS[name]}</svg>
{/snippet}


<div class="dash">
	{#if docError}<div class="mb-3 w-full rounded-lg bg-red-50 p-3 text-sm text-red-700">{docError}</div>{/if}

	{#if loading}
		<p class="muted">Loading…</p>
	{:else}
		<section class="welcome">
			<div class="w-text">
				<p class="w-hi">Welcome back,</p>
				<h1>{who}! <span class="hand" aria-hidden="true">👋</span></h1>
				<p class="w-sub">Your registration journey<br />is on track.</p>
				<a href="/admin/applications" class="w-btn">View Activity <span class="w-arr">{@render ic('arrow')}</span></a>
			</div>
			<img class="w-img" src="/img/nurse.png" alt="" />
		</section>

		<section class="stats">
			<a href="/admin/applications" class="stat s-green"><span class="st-ic g">{@render ic('users')}</span><span class="st-num">{total.toLocaleString()}</span><span class="st-label">Applications</span><span class="pill p-green" class:down={trendDown}><i class="pi">{@render ic('trend')}</i>{trendText.replace(/^[↑↓]\s*/, '')}</span></a>
			<div class="stat s-orange"><span class="st-ic o">{@render ic('doc')}</span><span class="st-num">{forms.length}</span><span class="st-label">Total Forms</span><span class="pill p-orange"><i class="pi">{@render ic('chevron')}</i>All forms</span></div>
			<div class="stat s-green"><span class="st-ic g">{@render ic('toggle')}</span><span class="st-num">{activeCount}</span><span class="st-label">Active Forms</span><span class="pill p-green"><i class="pi dotp">{@render ic('dot')}</i>Live now</span></div>
			<a href="/admin/notes" class="stat s-note"><span class="st-ic o">{@render ic('note')}</span><span class="st-num">{noteCount ?? '–'}</span><span class="st-label">Notes</span><span class="pill p-blue"><i class="pi">{@render ic('lock')}</i>Private notes</span></a>
		</section>

		<div class="sec"><h2><span class="sec-ic o">{@render ic('bolt')}</span>Quick Actions</h2><button type="button" class="sec-link" onclick={() => (showAllActions = !showAllActions)}>{showAllActions ? 'Show less' : 'See all'} <i>{@render ic('arrow')}</i></button></div>
		<section class="quick">
			<a href="/admin/forms/new" class="tile t-dark"><span class="t-ic plain">{@render ic('docPlus')}</span><span class="t-row"><b>New Form</b><i class="t-go">{@render ic('chevron')}</i></span></a>
			<button type="button" class="tile t-green" onclick={() => (showCsv = true)}><em class="tag tag-csv">CSV</em><span class="t-ic g">{@render ic('cloudUp')}</span><span class="t-row"><b>Upload CSV</b><i class="t-go">{@render ic('chevron')}</i></span></button>
			<a href="/admin/forms/import-quiz" class="tile t-peach"><span class="t-ic o">{@render ic('clipboard')}</span><span class="t-row"><b>Paste Quiz</b><i class="t-go">{@render ic('chevron')}</i></span></a>
			<a href="/admin/notes/new" class="tile t-peach"><span class="t-ic o">{@render ic('pencilDoc')}</span><span class="t-row"><b>Paste Notes</b><i class="t-go">{@render ic('chevron')}</i></span></a>
			<label class="tile t-dark" class:busy={docBusy}><em class="tag tag-docx">DOCX</em><span class="t-ic plain">{@render ic('wordDoc')}</span><span class="t-row"><b>{docBusy ? 'Reading…' : 'Word File'}</b><i class="t-go">{@render ic('chevron')}</i></span>
				<input type="file" class="sr-only" accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document" onchange={onWordFile} disabled={docBusy} />
			</label>
			<a href="/admin/applications" class="tile t-green"><span class="t-ic g">{@render ic('users')}</span><span class="t-row"><b>Applications</b><i class="t-go">{@render ic('chevron')}</i></span></a>
			{#if showAllActions}
				<a href="/admin/forms/import" class="tile t-peach"><span class="t-ic o">{@render ic('doc')}</span><span class="t-row"><b>Paste Form</b><i class="t-go">{@render ic('chevron')}</i></span></a>
				<a href="/admin/payments" class="tile t-green"><span class="t-ic g">{@render ic('clipboard')}</span><span class="t-row"><b>Payments</b><i class="t-go">{@render ic('chevron')}</i></span></a>
			{/if}
		</section>

		<label class="search">
			<span class="search-ic">{@render ic('search')}</span>
			<input type="search" placeholder="Search forms, collections, notes..." bind:value={formSearch} />
		</label>

		{#if !formSearch.trim()}
			<div class="sec"><h2><span class="sec-ic g">{@render ic('layers')}</span>Collections</h2><button type="button" class="sec-link" onclick={() => (showAllCols = !showAllCols)}>{showAllCols ? 'Show less' : 'See all'} <i>{@render ic('arrow')}</i></button></div>
			<div class="cols">
				{#each FOLDERS.slice(0, showAllCols ? FOLDERS.length : 1) as fo (fo.kind)}
					<a href="/admin/folder/{fo.kind}" class="col">
						{#if fo.img}<img class="col-img" src={fo.img} alt="" />{:else}<span class="col-img col-ph" style="--tone:{fo.tone}">{@render ic(fo.icon)}</span>{/if}
						<span class="col-txt"><b>{fo.title}</b><small>{fo.sub}</small></span>
						<span class="col-badge">{allIn(fo.kind)} form{allIn(fo.kind) === 1 ? '' : 's'}</span>
						<span class="col-chev">{@render ic('chevron')}</span>
					</a>
				{/each}
				{#if showAllCols}
					<a href="/admin/notes" class="col">
						<span class="col-img col-ph" style="--tone:#7b55d0">{@render ic('note')}</span>
						<span class="col-txt"><b>Notes</b><small>Private notes and reference materials</small></span>
						<span class="col-badge">{noteCount === null ? '…' : `${noteCount} note${noteCount === 1 ? '' : 's'}`}</span>
						<span class="col-chev">{@render ic('chevron')}</span>
					</a>
				{/if}
			</div>
		{:else}
			{#if shownForms.length}
				<h2>Matching forms</h2>
				<div class="res">
					{#each shownForms.slice(0, 20) as f (f.id)}
						<a href="/admin/forms/{f.id}/applications" class="res-row"><b>{f.title || f.id}</b><small>{f.counter || 0} application{(f.counter || 0) === 1 ? '' : 's'} · {closedReason(f) ? 'Closed' : 'Live'}</small></a>
					{/each}
				</div>
			{/if}
			{#if shownNotes.length}
				<h2>Matching notes</h2>
				<div class="res">
					{#each shownNotes as n (n.id)}
						<a href="/admin/notes/{n.id}" class="res-row"><b>{n.title}</b><small>Note</small></a>
					{/each}
				</div>
			{/if}
			<h2>Matching applications</h2>
			<div class="res">
				{#if loadingApps || allApps === null}
					<p class="muted">Searching…</p>
				{:else}
					{#each matchedApps as a (a.id)}
						<a href="/admin/forms/{a.formId}/applications?q={encodeURIComponent(a.applicationNumber)}" class="res-row">
							<b>{nameOfApp(a) || '—'}</b>
							<small class="mono">{a.applicationNumber}</small>
							<small>{titleOf(a.formId)} · {new Date(a.submittedAt).toLocaleDateString()} · {a.status}</small>
						</a>
					{:else}
						<p class="muted">No applications match "{formSearch.trim()}".</p>
					{/each}
				{/if}
			</div>
		{/if}

		{#if !formSearch.trim()}
			<div class="sec"><h2><span class="sec-ic o">{@render ic('clock')}</span>Recent Activity</h2><a href="/admin/applications" class="sec-link">View all <i>{@render ic('arrow')}</i></a></div>
			<section class="feed">
				{#if recentLoading}<p class="empty">Loading…</p>
				{:else if !recent.length}<p class="empty">No applications yet.</p>
				{:else}
					{#each recent as a (a.id)}
						{@const l = look(a.status)}
						<a href="/admin/forms/{a.formId}/applications?q={encodeURIComponent(a.applicationNumber || '')}" class="row">
							<span class="r-ic tone-{l.tone}">{@render ic(l.icon)}</span>
							<span class="r-txt"><b>{l.title}</b><small>{nameOfApp(a) || a.applicationNumber} · {titleOf(a.formId)}</small></span>
							<span class="r-meta"><em class="badge-{l.tone}">{l.badge}</em><small>{day(a.submittedAt)} • {clock(a.submittedAt)}</small></span>
						</a>
					{/each}
				{/if}
			</section>
		{/if}
	{/if}
</div>

<svelte:window onkeydown={(e) => { if (showCsv && e.key === 'Escape') closeCsv(); }} />

{#if showCsv}
	<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
	<div class="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onclick={(e) => { if (e.target === e.currentTarget) closeCsv(); }}>
		<div class="card max-h-[90vh] w-full max-w-md space-y-3 overflow-y-auto" role="dialog" aria-modal="true" aria-label="Upload CSV file">
			<div class="flex items-start justify-between gap-2">
				<h2 class="text-lg font-bold">Upload CSV file</h2>
				<button type="button" class="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700" aria-label="Close" onclick={closeCsv}>✕</button>
			</div>
			<div class="rounded-lg border border-dashed border-teal-300 bg-teal-50/60 p-3">
				<label class="label" for="dashcsv">Upload a CSV file</label>
				<input class="input file:mr-3 file:rounded file:border-0 file:bg-teal-100 file:px-3 file:py-1 file:text-teal-800" id="dashcsv" type="file" accept=".csv,.txt,text/csv" onchange={(e) => (csvFile = e.currentTarget.files?.[0] ?? null)} />
				<p class="mt-1 text-xs text-slate-600">Columns: <code>question, option_a, option_b, option_c, option_d, answer</code> (letter such as B, or A,C for several), plus optional <code>explanation, topic, marks, image</code> (image = Imgur/ImgChest link). Extra columns like year are ignored.</p>
				<button type="button" class="btn-ghost mt-2 !px-3 !py-1 text-sm" onclick={downloadQuizTemplate}>⬇ Download CSV template</button>
			</div>
			<div class="flex flex-wrap gap-2">
				<button type="button" class="btn" onclick={previewCsv} disabled={!csvFile || csvBusy}>{csvBusy ? 'Reading…' : 'Preview quiz'}</button>
				<button type="button" class="btn-ghost" onclick={useExample}>Use example</button>
			</div>
		</div>
	</div>
{/if}

<style>
	.dash { --text: #0d2a18; --sub: #5f6f64; --card: #ffffff; --line: #f1e3d0; --shadow: 0 1px 2px rgba(13, 59, 30, .05), 0 8px 20px -10px rgba(13, 59, 30, .22); color: var(--text); font-family: inherit; }
	:global(html.dark) .dash { --text: #f1f5ef; --sub: #a9bcaf; --card: #14301f; --line: #2a4a37; }
	.dash :global(svg) { width: 100%; height: 100%; }
	.muted { color: var(--sub); }
	.mono { font-family: ui-monospace, monospace; }
	h2 { display: flex; align-items: center; gap: .65rem; margin: 0; font-size: 1.5rem; font-weight: 700; color: #0b5a2b; }
	:global(html.dark) h2 { color: #9fe3b8; }

	/* welcome card */
	.welcome { position: relative; overflow: hidden; min-height: 17.5rem; margin-top: .2rem; border-radius: 2rem; background: linear-gradient(120deg, #fff8f0 0%, #fde6cf 70%, #fbd9b8 100%); box-shadow: var(--shadow); border: 1px solid #f6dcc0; }
	.w-text { position: relative; z-index: 2; max-width: 62%; padding: 2rem 0 1.6rem 1.5rem; }
	.w-hi { margin: 0; font-size: 1.6rem; font-weight: 500; color: #0b5a2b; }
	.welcome h1 { margin: .1rem 0 .4rem; font-size: 2.35rem; font-weight: 800; line-height: 1.1; color: #0d2a18; letter-spacing: -.02em; overflow-wrap: anywhere; }
	.hand { font-size: 2.2rem; display: inline-block; }
	.w-sub { margin: 0 0 1.1rem; font-size: 1.2rem; line-height: 1.35; color: #3b4a40; }
	.w-btn { display: inline-flex; align-items: center; gap: .6rem; padding: .85rem 1.4rem; border-radius: 9999px; background: linear-gradient(180deg, #ff7a17, #e85d04); color: #fff; font-size: 1.15rem; font-weight: 700; text-decoration: none; box-shadow: 0 10px 18px -8px rgba(232, 93, 4, .8); }
	.w-arr { display: inline-flex; width: 1.4rem; height: 1.4rem; }
	.w-img { position: absolute; right: 0; bottom: 0; height: 100%; width: auto; max-width: 58%; object-fit: cover; object-position: right bottom; -webkit-mask-image: linear-gradient(to right, transparent 0, #000 24%); mask-image: linear-gradient(to right, transparent 0, #000 24%); z-index: 1; }
	:global(html.dark) .welcome { background: linear-gradient(120deg, #17382a, #2a2a1c); border-color: #2a4a37; }
	:global(html.dark) .welcome h1 { color: #f1f5ef; } :global(html.dark) .w-hi { color: #9fe3b8; } :global(html.dark) .w-sub { color: #cfe0d4; }

	/* stats */
	.stats { display: grid; grid-template-columns: repeat(4, 1fr); gap: .55rem; margin-top: .9rem; }
	.stat { display: flex; flex-direction: column; align-items: center; gap: .15rem; min-width: 0; padding: .8rem .3rem .7rem; border-radius: 1.3rem; text-align: center; text-decoration: none; color: var(--text); box-shadow: var(--shadow); }
	.s-green { background: #fff; border: 1.5px solid #bfe3c8; }
	.s-orange { background: linear-gradient(#fff4e6, #ffe9d2); border: 1.5px solid #f9cfa3; }
	.s-note { background: #fff; border: 1.5px solid #f6dcc0; }
	:global(html.dark) .stat { background: var(--card); }
	.st-ic { display: grid; place-items: center; width: 3.7rem; height: 3.7rem; padding: .95rem; border-radius: 50%; color: #fff; margin-bottom: .2rem; }
	.st-ic.g { background: linear-gradient(145deg, #12903f, #07501f); }
	.st-ic.o { background: linear-gradient(145deg, #ff8426, #e85d04); }
	.st-num { font-size: 2.2rem; font-weight: 800; line-height: 1.05; }
	.st-label { font-size: .85rem; color: #2f3f35; }
	:global(html.dark) .st-label { color: #cfe0d4; }
	.pill { display: inline-flex; align-items: center; justify-content: center; gap: .25rem; max-width: 100%; margin-top: .45rem; padding: .3rem .45rem; border-radius: 9999px; font-size: .68rem; font-weight: 600; line-height: 1.1; white-space: nowrap; overflow: hidden; }
	.pi { display: inline-flex; flex: none; width: .85rem; height: .85rem; }
	.p-green { background: #dff3e4; color: #0b6b2f; } .p-green.down { background: #fde2e2; color: #c02626; }
	.p-orange { background: #fde3c7; color: #d35400; }
	.p-blue { background: #e8edf6; color: #1f3a66; }
	.dotp { width: .6rem; height: .6rem; }

	/* section heads */
	.sec { display: flex; align-items: center; justify-content: space-between; margin: 1.6rem 0 .8rem; }
	.sec-ic { display: inline-grid; place-items: center; width: 3.1rem; height: 3.1rem; padding: .8rem; border-radius: 50%; color: #fff; flex: none; }
	.sec-ic.o { background: linear-gradient(145deg, #ff8426, #e85d04); }
	.sec-ic.g { background: linear-gradient(145deg, #12903f, #07501f); }
	.sec-link { display: inline-flex; align-items: center; gap: .45rem; padding: 0; border: 0; background: none; color: #0b6b2f; font: inherit; font-size: 1.15rem; font-weight: 600; text-decoration: none; cursor: pointer; }
	.sec-link i { display: inline-flex; width: 1.4rem; height: 1.4rem; font-style: normal; }
	:global(html.dark) .sec-link { color: #9fe3b8; }

	/* quick actions */
	.quick { display: grid; grid-template-columns: repeat(3, 1fr); gap: .6rem; }
	.tile { position: relative; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: .65rem; min-width: 0; min-height: 8.6rem; padding: .9rem .4rem .8rem; border-radius: 1.4rem; text-align: center; text-decoration: none; cursor: pointer; font: inherit; box-shadow: var(--shadow); }
	.tile.busy { opacity: .6; }
	.t-ic { display: grid; place-items: center; width: 3.7rem; height: 3.7rem; padding: .95rem; border-radius: 50%; color: #fff; }
	.t-ic.g { background: linear-gradient(145deg, #12903f, #07501f); }
	.t-ic.o { background: linear-gradient(145deg, #ff8426, #e85d04); }
	.t-ic.plain { background: none; width: 3.9rem; height: 3.9rem; padding: .35rem; }
	.t-row { display: flex; align-items: center; justify-content: center; gap: .3rem; max-width: 100%; }
	.t-row b { font-size: clamp(.82rem, 3.7vw, 1.05rem); font-weight: 700; white-space: nowrap; }
	.t-go { display: inline-flex; flex: none; width: 1.1rem; height: 1.1rem; font-style: normal; }
	.t-dark { color: #fff; background: linear-gradient(150deg, #0f7a35, #07501f); border: 1px solid #07501f; }
	.t-green { color: #0b5a2b; background: #eaf6ec; border: 1.5px solid #c8e6cf; }
	.t-peach { color: #0d2a18; background: #fff1e3; border: 1.5px solid #fad9b8; }
	:global(html.dark) .t-green { background: #163a25; color: #cfeedb; border-color: #2a4a37; }
	:global(html.dark) .t-peach { background: #3a2410; color: #ffe3c8; border-color: #5a3a1c; }
	.tag { position: absolute; top: .45rem; right: .45rem; padding: .15rem .55rem; border-radius: .55rem; color: #fff; font-style: normal; font-size: .82rem; font-weight: 800; line-height: 1.2; }
	.tag-csv { background: #0b6b2f; } .tag-docx { background: #1d6ae5; }

	/* search */
	.search { display: flex; align-items: center; gap: .7rem; margin-top: 1.3rem; padding: .85rem 1.1rem; border: 1.5px solid var(--line); border-radius: 9999px; background: var(--card); box-shadow: var(--shadow); }
	.search:focus-within { border-color: #f26a0f; }
	.search-ic { width: 1.4rem; height: 1.4rem; flex: none; color: #0b6b2f; }
	.search input { flex: 1; min-width: 0; border: 0; outline: 0; background: transparent; color: var(--text); font: inherit; font-size: 1.02rem; }
	.search input::placeholder { color: var(--sub); opacity: .85; }

	/* collections */
	.cols { display: grid; gap: .7rem; }
	.col { display: flex; align-items: center; gap: .9rem; padding: .35rem .9rem .35rem .35rem; border-radius: 1.5rem; text-decoration: none; color: var(--text); background: linear-gradient(100deg, #fff4e6, #fdeedd); border: 1.5px solid #f6dcc0; box-shadow: var(--shadow); }
	:global(html.dark) .col { background: var(--card); border-color: #2a4a37; }
	.col-img { flex: none; width: 8.6rem; height: 6.6rem; border-radius: 1.2rem; object-fit: cover; }
	.col-ph { display: grid; place-items: center; padding: 1.7rem 2.6rem; color: #fff; background: linear-gradient(145deg, color-mix(in srgb, var(--tone) 80%, #fff), var(--tone)); }
	.col-txt { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: .1rem; }
	.col-txt b { font-size: 1.3rem; font-weight: 800; color: #0b5a2b; line-height: 1.15; }
	.col-txt small { font-size: 1rem; line-height: 1.3; color: #3b4a40; }
	:global(html.dark) .col-txt b { color: #9fe3b8; } :global(html.dark) .col-txt small { color: #cfe0d4; }
	.col-badge { flex: none; align-self: center; padding: .45rem .9rem; border-radius: 9999px; background: #fcd9b2; color: #d35400; font-size: 1.05rem; font-weight: 700; white-space: nowrap; }
	.col-chev { flex: none; width: 1.5rem; height: 1.5rem; color: #0d2a18; }
	:global(html.dark) .col-chev { color: #f1f5ef; }
	@media (max-width: 520px) { .col { flex-wrap: wrap; } .col-img { width: 7.2rem; height: 6rem; } .col-badge { font-size: .95rem; padding: .35rem .75rem; } .col-txt b { font-size: 1.2rem; } .col-txt small { font-size: .92rem; } }

	/* search results */
	.res { display: grid; gap: .55rem; }
	.res-row { display: flex; flex-direction: column; gap: .1rem; padding: .75rem 1rem; border: 1px solid var(--line); border-radius: 1rem; background: var(--card); color: var(--text); text-decoration: none; box-shadow: var(--shadow); }
	.res-row:hover { border-color: #f26a0f; }
	.res-row small { color: var(--sub); }

	/* activity */
	.feed { border-radius: 1.4rem; overflow: hidden; background: var(--card); border: 1.5px solid var(--line); box-shadow: var(--shadow); }
	.row { display: flex; align-items: center; gap: .85rem; padding: .85rem .9rem; text-decoration: none; color: var(--text); border-bottom: 1px solid var(--line); }
	.row:last-child { border-bottom: 0; }
	.row:hover { background: #fff7ee; }
	:global(html.dark) .row:hover { background: #1b3d29; }
	.r-ic { flex: none; width: 3.2rem; height: 3.2rem; padding: .8rem; border-radius: 50%; color: #fff; }
	.tone-green { background: linear-gradient(145deg, #12903f, #07501f); }
	.tone-gold { background: linear-gradient(145deg, #ff8426, #e85d04); }
	.tone-slate { background: linear-gradient(145deg, #6b7a99, #4b5873); }
	.tone-red { background: linear-gradient(145deg, #f25b5b, #dc2f3a); }
	.r-txt { flex: 1; min-width: 0; display: flex; flex-direction: column; line-height: 1.3; }
	.r-txt b { font-size: 1.05rem; font-weight: 700; }
	.r-txt small { color: var(--sub); font-size: .9rem; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
	.r-meta { flex: none; display: flex; flex-direction: column; align-items: flex-start; gap: .25rem; }
	.r-meta em { font-style: normal; padding: .1rem .65rem; border-radius: 9999px; font-size: .82rem; font-weight: 600; }
	.r-meta small { font-size: .82rem; color: var(--sub); white-space: nowrap; }
	.badge-green { background: #dcf3e2; color: #1a6b36; } .badge-gold { background: #fde3c7; color: #d35400; }
	.badge-slate { background: #fdeccd; color: #a2640a; } .badge-red { background: #fde2e2; color: #c02626; }
	.empty { margin: 0; padding: 1.3rem; text-align: center; color: var(--sub); }
	@media (max-width: 500px) { .r-meta small { display: none; } .r-meta { align-items: flex-end; } .r-ic { width: 2.8rem; height: 2.8rem; padding: .7rem; } }

	@media (min-width: 720px) {
		.quick { grid-template-columns: repeat(4, 1fr); }
		.cols { grid-template-columns: repeat(2, 1fr); }
		.welcome { min-height: 19rem; }
	}
	@media (max-width: 380px) {
		.welcome h1 { font-size: 1.9rem; } .w-hi { font-size: 1.3rem; } .w-sub { font-size: 1rem; } .w-btn { font-size: 1rem; padding: .7rem 1.1rem; }
		.st-num { font-size: 1.8rem; } .st-ic { width: 3rem; height: 3rem; padding: .75rem; } .pill { font-size: .6rem; }
	}
	@media (prefers-reduced-motion: reduce) { * { transition: none !important; } }
</style>
