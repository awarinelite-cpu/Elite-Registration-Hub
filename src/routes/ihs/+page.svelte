<script>
	import { onMount } from 'svelte';
	import { ihs } from '$lib/ihsSession.svelte.js';
	import { hub, loadHub, addCluster, sitesOf, reportsOfCluster } from '$lib/ihsData.svelte.js';
	import { REPORT_FIELDS, showValue, showTime } from '$lib/ihs.js';
	import HubIcon from '$lib/HubIcon.svelte';

	const dateField = REPORT_FIELDS.find((f) => f.key === 'date');
	let adding = $state(false);
	let name = $state('');
	let busy = $state(false);
	let error = $state('');

	onMount(() => loadHub(ihs.uid));

	const month = new Date().toISOString().slice(0, 7);
	const thisMonth = $derived(hub.reports.filter((r) => String(r.date || '').startsWith(month)).length);
	const unassigned = $derived(hub.reports.filter((r) => !r.clusterId).length);
	const recent = $derived(hub.reports.slice(0, 5));
	const clusterName = (id) => hub.clusters.find((c) => c.id === id)?.name || '';

	async function create(e) {
		e.preventDefault();
		if (!name.trim()) return;
		busy = true;
		error = '';
		try {
			await addCluster(ihs.uid, name);
			name = '';
			adding = false;
		} catch {
			error = 'Could not create the cluster. Check your connection and try again.';
		}
		busy = false;
	}
</script>

<svelte:head><title>Dashboard — IHS DMO</title></svelte:head>

<section class="hub-welcome">
	<div class="txt">
		<h1>Diesel Monitoring</h1>
		<p>Clusters, sites and every delivery report in one place.</p>
		<a class="hub-cta" href="/ihs/new"><span class="inline-block h-4 w-4"><HubIcon name="plus" /></span> New report</a>
	</div>
	<img src="/img/nurse.png" alt="" />
</section>

<section class="hub-stats">
	<div class="hub-stat"><b>{hub.clusters.length}</b><span>Clusters</span></div>
	<div class="hub-stat"><b>{hub.sites.length}</b><span>Sites</span></div>
	<div class="hub-stat"><b>{hub.reports.length}</b><span>Reports</span></div>
	<div class="hub-stat"><b>{thisMonth}</b><span>This month</span></div>
</section>

<div class="hub-head">
	<h2><span class="hub-dot g"><HubIcon name="cluster" /></span>Clusters</h2>
	<button type="button" class="hub-link" onclick={() => (adding = !adding)}>{adding ? 'Cancel' : '+ New cluster'}</button>
</div>

{#if adding}
	<form class="hub-add" onsubmit={create}>
		{#if error}<div class="rounded-lg bg-red-50 p-2 text-sm text-red-700" role="alert">{error}</div>{/if}
		<label class="label" for="cl-name">Cluster name</label>
		<input class="input" id="cl-name" bind:value={name} placeholder="e.g. Ikeja Cluster" maxlength="80" required />
		<button class="btn" disabled={busy || !name.trim()}>{busy ? 'Creating…' : 'Create cluster'}</button>
	</form>
{/if}

{#if hub.status === 'loading' || hub.status === 'idle'}
	<div class="py-8 text-center text-slate-500">Loading…</div>
{:else if hub.status === 'error'}
	<div class="hub-empty">Could not load your clusters. Check your connection, then refresh. If it keeps happening, the latest Firestore rules may not be deployed yet.</div>
{:else if !hub.clusters.length}
	<div class="hub-empty">No cluster yet. Tap <b>+ New cluster</b> to create your first one (for example “Ikeja Cluster”), then add its sites.</div>
{:else}
	<div class="hub-list">
		{#each hub.clusters as c (c.id)}
			{@const sn = sitesOf(c.id).length}
			{@const rn = reportsOfCluster(c.id).length}
			<a href="/ihs/clusters/{c.id}" class="hub-row">
				<span class="ic"><HubIcon name="cluster" /></span>
				<span class="t"><b>{c.name}</b><small>{sn} site{sn === 1 ? '' : 's'} · {rn} report{rn === 1 ? '' : 's'}</small></span>
				<span class="go" aria-hidden="true">›</span>
			</a>
		{/each}
	</div>
{/if}

{#if unassigned}
	<a href="/ihs/reports" class="hub-empty mt-3 block no-underline">{unassigned} older report{unassigned === 1 ? '' : 's'} not under a cluster. <b class="underline">View</b></a>
{/if}

<div class="hub-head">
	<h2><span class="hub-dot o"><HubIcon name="clock" /></span>Recent reports</h2>
	<a href="/ihs/reports" class="hub-link">View all ›</a>
</div>
{#if hub.status === 'ok' && !recent.length}
	<div class="hub-empty">No report saved yet.</div>
{:else}
	<div class="hub-list">
		{#each recent as r (r.id)}
			<a href="/ihs/{r.id}" class="hub-row">
				<span class="ic o"><HubIcon name="report" /></span>
				<span class="t"><b>{r.siteName || r.siteId || 'Unnamed site'}</b><small>{clusterName(r.clusterId) ? clusterName(r.clusterId) + ' · ' : ''}{showValue(dateField, r.date)}{r.createdAt ? ` · ${showTime(r.createdAt)}` : ''}</small></span>
				<span class="go" aria-hidden="true">›</span>
			</a>
		{/each}
	</div>
{/if}
