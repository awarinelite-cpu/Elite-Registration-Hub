<script>
	import { onMount } from 'svelte';
	import { page } from '$app/state';
	import { goto } from '$app/navigation';
	import { addDoc, collection } from 'firebase/firestore';
	import { firestore } from '$lib/firebase.js';
	import { ihs } from '$lib/ihsSession.svelte.js';
	import { hub, loadHub, sitesOf } from '$lib/ihsData.svelte.js';
	import { REPORT_TITLE } from '$lib/ihs.js';
	import IhsReportForm from '$lib/IhsReportForm.svelte';

	const siteParam = page.url.searchParams.get('site') || '';
	onMount(() => loadHub(ihs.uid));

	const site = $derived(hub.sites.find((s) => s.id === siteParam));
	const cluster = $derived(site ? hub.clusters.find((c) => c.id === site.clusterId) : null);

	async function save(data) {
		const now = Date.now();
		const ref = await addDoc(collection(firestore, 'ihsReports'), {
			...data,
			siteName: site.name,
			clusterId: site.clusterId,
			clusterName: cluster?.name || '',
			siteDocId: site.id,
			ownerId: ihs.uid,
			createdAt: now,
			updatedAt: now
		});
		await loadHub(ihs.uid);
		await goto(`/ihs/${ref.id}`);
	}
</script>

<svelte:head><title>New report — IHS DMO</title></svelte:head>

{#if hub.status === 'loading' || hub.status === 'idle'}
	<div class="py-10 text-center text-slate-500">Loading…</div>
{:else if site}
	<div class="mb-3">
		<a href="/ihs/sites/{site.id}" class="hub-crumb">← {site.name}</a>
		<h1 class="mt-1 text-xl font-extrabold">{REPORT_TITLE}</h1>
		<p class="text-sm text-slate-600">{cluster?.name ? cluster.name + ' · ' : ''}{site.name}. Fill in the sheet and save, then copy each value across to the IHS site.</p>
	</div>
	<IhsReportForm initial={{ siteName: site.name, siteId: site.siteId || '' }} lockSite onsave={save} />
{:else}
	<a href="/ihs" class="hub-crumb">← Dashboard</a>
	<h1 class="mb-1 mt-2 text-xl font-extrabold">New report</h1>
	<p class="mb-3 text-sm text-slate-600">Choose the site this report is for.</p>
	{#if !hub.clusters.length}
		<div class="hub-empty">Create a cluster and a site first. <a class="underline" href="/ihs">Go to dashboard</a></div>
	{:else}
		{#each hub.clusters as c (c.id)}
			{@const ss = sitesOf(c.id)}
			<h2 class="mb-1.5 mt-4 text-base font-bold text-teal-800">{c.name}</h2>
			{#if !ss.length}
				<a class="hub-empty block no-underline" href="/ihs/clusters/{c.id}">No site yet. <b class="underline">Add one</b></a>
			{:else}
				<div class="hub-list">
					{#each ss as s (s.id)}
						<a href="/ihs/new?site={s.id}" class="hub-row" data-sveltekit-reload>
							<span class="t"><b>{s.name}</b><small>{s.siteId || 'New report'}</small></span>
							<span class="go" aria-hidden="true">›</span>
						</a>
					{/each}
				</div>
			{/if}
		{/each}
	{/if}
{/if}
