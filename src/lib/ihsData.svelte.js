// Clusters -> sites -> reports for the signed-in IHS DMO user. Loaded once per visit and refreshed by each page.
import { addDoc, collection, deleteDoc, doc, getDocs, query, where } from 'firebase/firestore';
import { firestore } from '$lib/firebase.js';

export const hub = $state({ clusters: [], sites: [], reports: [], status: 'idle' }); // idle | loading | ok | error

const byName = (a, b) => String(a.name || '').localeCompare(String(b.name || ''), undefined, { sensitivity: 'base' });
const newest = (a, b) => String(b.date || '').localeCompare(String(a.date || '')) || (b.createdAt || 0) - (a.createdAt || 0);

export async function loadHub(uid) {
	if (!uid) return;
	if (hub.status !== 'ok') hub.status = 'loading';
	try {
		const own = (name) => getDocs(query(collection(firestore, name), where('ownerId', '==', uid)));
		const [c, s, r] = await Promise.all([own('ihsClusters'), own('ihsSites'), own('ihsReports')]);
		hub.clusters = c.docs.map((d) => ({ id: d.id, ...d.data() })).sort(byName);
		hub.sites = s.docs.map((d) => ({ id: d.id, ...d.data() })).sort(byName);
		hub.reports = r.docs.map((d) => ({ id: d.id, ...d.data() })).sort(newest);
		hub.status = 'ok';
	} catch {
		hub.status = 'error';
	}
}

export const sitesOf = (clusterId) => hub.sites.filter((s) => s.clusterId === clusterId);
export const reportsOfSite = (siteId) => hub.reports.filter((r) => r.siteDocId === siteId);
export const reportsOfCluster = (clusterId) => hub.reports.filter((r) => r.clusterId === clusterId);

export async function addCluster(uid, name) {
	const now = Date.now();
	await addDoc(collection(firestore, 'ihsClusters'), { name: name.trim().slice(0, 80), ownerId: uid, createdAt: now });
	await loadHub(uid);
}
export async function addSite(uid, clusterId, name, siteId) {
	const now = Date.now();
	const ref = await addDoc(collection(firestore, 'ihsSites'), { name: name.trim().slice(0, 120), siteId: (siteId || '').trim().slice(0, 60), clusterId, ownerId: uid, createdAt: now });
	await loadHub(uid);
	return ref.id;
}
export async function removeDoc(uid, col, id) {
	await deleteDoc(doc(firestore, col, id));
	await loadHub(uid);
}
