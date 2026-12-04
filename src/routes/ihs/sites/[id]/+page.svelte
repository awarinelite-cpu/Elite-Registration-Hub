<script>
	import { onMount } from 'svelte';
	import { page } from '$app/state';
	import { goto } from '$app/navigation';
	import { ihs } from '$lib/ihsSession.svelte.js';
	import { hub, loadHub, removeDoc, reportsOfSite } from '$lib/ihsData.svelte.js';
	import { REPORT_FIELDS, showValue, showTime } from '$lib/ihs.js';
	import HubIcon from '$lib/HubIcon.svelte';

	const id = page.params.id;
	const dateField = REPORT_FIELDS.find((f) => f.key === 'date');

	onMount(() => loadHub(ihs.uid));

	const site = $derived(hub.sites.find((s) => s.id === id));
	const cluster = $derived(site ? hub.clusters.find((c) => c.id === site.clusterId) : null);
	const reports = $derived(reportsOfSite(id));

	async function remove() {
		if (reports.length) return alert('This site has reports. Delete them first.');
		if (!confirm(`Delete ${site.name}? This cannot be undone.`)) return;
		const back = site.clusterId ? `/ihs/clusters/${site.clusterId}` : '/ihs';
		try {
			await removeDoc(ihs.uid, 'ihsSites', id);
			await goto(back);
		} catch {
			alert('Could not delete. Check your connection and try again.');
		}
	}
</script>

<svelte:head><title>{site?.name || 'Site'} — IHS DMO</title></svelte:head>

{#if hub.status === 'loading' || hub.status === 'idle'}
	<a href="/ihs" class="hub-crumb">← Dashboard</a>
	<div class="py-10 text-center text-slate-500">Loading…</div>
{:else if !site}
	<a href="/ihs" class="hub-crumb">← Dashboard</a>
	<div class="hub-empty mt-3">Site not found.</div>
{:else}
	<a href={cluster ? `/ihs/clusters/${cluster.id}` : '/ihs'} class="hub-crumb">← {cluster?.name || 'Dashboard'}</a>
	<div class="mb-1 mt-2 flex items-start justify-between gap-3">
		<div class="min-w-0">
			<h1 class="text-2xl font-extrabold">{site.name}</h1>
			<p class="text-sm text-slate-600">{site.siteId ? site.siteId + ' · ' : ''}{reports.length} report{reports.length === 1 ? '' : 's'}</p>
		</div>
		<a class="hub-cta shrink-0" href="/ihs/new?site={id}">+ New report</a>
	</div>

	<div class="hub-head">
		<h2><span class="hub-dot g"><HubIcon name="report" /></span>Reports</h2>
	</div>
	{#if !reports.length}
		<div class="hub-empty">No report for this site yet. Tap <b>+ New report</b> to fill the sheet.</div>
	{:else}
		<div class="hub-list">
			{#each reports as r (r.id)}
				<a href="/ihs/{r.id}" class="hub-row">
					<span class="ic o"><HubIcon name="report" /></span>
					<span class="t"><b>{showValue(dateField, r.date)}</b><small>{r.truckNo ? 'Truck ' + r.truckNo : 'Report'}{r.createdAt ? ` · ${showTime(r.createdAt)}` : ''}</small></span>
					<span class="go" aria-hidden="true">›</span>
				</a>
			{/each}
		</div>
	{/if}

	<button type="button" class="btn-ghost mt-6 !text-red-700" onclick={remove}>Delete site</button>
{/if}
