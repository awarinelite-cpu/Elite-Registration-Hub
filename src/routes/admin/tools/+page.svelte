<script>
	import { goto } from '$app/navigation';
	import { QUIZ_SAMPLE, handoff, noteHandoff, downloadQuizTemplate, titleFromFile } from '$lib/quizImport.js';
	import { docxToNoteText } from '$lib/docxImport.js';
	import BackButton from '$lib/BackButton.svelte';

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
		down: '<path d="M6 9l6 6 6-6"/>',
		dot: '<circle cx="12" cy="12" r="6" fill="currentColor" stroke="none"/>'
	};

	const TILES = [
		{ href: '/admin/forms/new', title: 'New Form', sub: 'Build a form from scratch', icon: 'docPlus', tone: 'dark' },
		{ act: 'csv', title: 'Upload CSV', sub: 'Import quiz questions', icon: 'cloudUp', tone: 'green', tag: 'CSV' },
		{ href: '/admin/forms/import-quiz', title: 'Paste Quiz', sub: 'Paste questions as text', icon: 'clipboard', tone: 'peach' },
		{ href: '/admin/notes/new', title: 'Paste Notes', sub: 'Create a note', icon: 'pencilDoc', tone: 'peach' },
		{ act: 'word', title: 'Word File', sub: 'Turn a .docx into a note', icon: 'wordDoc', tone: 'dark', tag: 'DOCX' },
		{ href: '/admin/applications', title: 'Applications', sub: 'Everything submitted', icon: 'users', tone: 'green' },
		{ href: '/admin/forms/import', title: 'Paste Form', sub: 'Create a form from pasted text', icon: 'doc', tone: 'peach' },
		{ href: '/admin/payments', title: 'Payments', sub: 'Payment and fee details', icon: 'clipboard', tone: 'green' },
		{ href: '/admin', title: 'Collections & search', sub: 'All forms, notes and search', icon: 'layers', tone: 'peach' }
	];
</script>

<svelte:head><title>All actions · Elite Registration Hub</title></svelte:head>
<svelte:window onkeydown={(e) => { if (showCsv && e.key === 'Escape') closeCsv(); }} />

{#snippet ic(name)}
	<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">{@html ICONS[name]}</svg>
{/snippet}

<BackButton />
<h1 class="mb-1 mt-2 text-2xl font-extrabold">All actions</h1>
<p class="mb-4 text-slate-600">Collections, imports and search in one place.</p>
{#if docError}<div class="mb-3 w-full rounded-lg bg-red-50 p-3 text-sm text-red-700">{docError}</div>{/if}

<section class="grid">
	{#each TILES as t (t.title)}
		{#snippet inner()}
			{#if t.tag}<em class="tag tag-{t.tag.toLowerCase()}">{t.tag}</em>{/if}
			<span class="t-ic {t.tone === 'dark' ? 'plain' : t.tone === 'green' ? 'g' : 'o'}">{@render ic(t.icon)}</span>
			<span class="t-txt"><b>{t.title === 'Word File' && docBusy ? 'Reading…' : t.title}</b><small>{t.sub}</small></span>
		{/snippet}
		{#if t.href}
			<a href={t.href} class="tile t-{t.tone}">{@render inner()}</a>
		{:else if t.act === 'csv'}
			<button type="button" class="tile t-{t.tone}" onclick={() => (showCsv = true)}>{@render inner()}</button>
		{:else}
			<label class="tile t-{t.tone}" class:busy={docBusy}>{@render inner()}
				<input type="file" class="sr-only" accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document" onchange={onWordFile} disabled={docBusy} />
			</label>
		{/if}
	{/each}
</section>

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
	.grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: .7rem; }
	.tile { position: relative; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: .5rem; min-height: 8rem; padding: .8rem .6rem; border-radius: 1.2rem; text-align: center; text-decoration: none; cursor: pointer; font: inherit; box-shadow: 0 1px 2px rgba(13, 59, 30, .05), 0 8px 20px -10px rgba(13, 59, 30, .22); }
	.tile.busy { opacity: .6; }
	.t-ic { display: grid; place-items: center; width: 2.9rem; height: 2.9rem; padding: .7rem; border-radius: 50%; color: #fff; }
	.t-ic.g { background: linear-gradient(145deg, #12903f, #07501f); }
	.t-ic.o { background: linear-gradient(145deg, #ff8426, #e85d04); }
	.t-ic.plain { background: none; padding: .2rem; }
	.t-ic :global(svg) { width: 100%; height: 100%; }
	.t-txt { display: flex; flex-direction: column; gap: .1rem; }
	.t-txt b { font-size: 1rem; font-weight: 700; }
	.t-txt small { font-size: .78rem; opacity: .8; line-height: 1.25; }
	.t-dark { color: #fff; background: linear-gradient(150deg, #0f7a35, #07501f); border: 1px solid #07501f; }
	.t-green { color: #0b5a2b; background: #eaf6ec; border: 1.5px solid #c8e6cf; }
	.t-peach { color: #0d2a18; background: #fff1e3; border: 1.5px solid #fad9b8; }
	:global(html.dark) .t-green { background: #163a25; color: #cfeedb; border-color: #2a4a37; }
	:global(html.dark) .t-peach { background: #3a2410; color: #ffe3c8; border-color: #5a3a1c; }
	.tag { position: absolute; top: .45rem; right: .45rem; padding: .1rem .4rem; border-radius: .45rem; color: #fff; font-style: normal; font-size: .68rem; font-weight: 800; }
	.tag-csv { background: #0b6b2f; } .tag-docx { background: #1d6ae5; }
	@media (min-width: 720px) { .grid { grid-template-columns: repeat(3, 1fr); } }
</style>
