import axios from 'axios';
import { USE_MOCK, API_BASE_URL } from '../config/env';

let connection;
function database() {
  if (!connection) connection = new Promise((resolve, reject) => {
    const request = indexedDB.open('dhara-documents', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('files');
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => { connection = null; reject(request.error); };
  });
  return connection;
}
export async function saveFiles(files) {
  if (!files.length) return [];
  if (!USE_MOCK) {
    const form = new FormData();
    for (const file of files) form.append('files',file);
    return (await axios.post(API_BASE_URL + '/documents',form)).data;
  }
  const db = await database();
  const documents = Array.from(files, file => ({ key: crypto.randomUUID(), name: file.name, size: file.size, type: file.type }));
  return new Promise((resolve, reject) => {
    const tx = db.transaction('files', 'readwrite');
    documents.forEach((doc,i) => tx.objectStore('files').put(files[i], doc.key));
    tx.oncomplete = () => resolve(documents);
    tx.onabort = () => reject(tx.error);
    tx.onerror = () => reject(tx.error);
  });
}
export async function downloadFile(doc) {
  if (!USE_MOCK) {
    const {data} = await axios.get(API_BASE_URL + '/documents/' + encodeURIComponent(doc.key),{responseType:'blob'});
    downloadBlob(data,doc.name);
    return;
  }
  const db = await database();
  const blob = await new Promise((resolve, reject) => {
    const req = db.transaction('files').objectStore('files').get(doc.key);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  if (!blob) throw Error('File unavailable in this browser.');
  downloadBlob(blob, doc.name);
}
export function downloadBlob(blob, name) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}
export function exportCases(apps) {
  const rows = [['Case ID','Project','State','District','Area (acres)','Stage','Status','Last update'],
    ...apps.map(a => [a.id,a.projectName,a.state,a.district,a.landAreaAcres,a.currentStage,a.closedAt ? 'Completed' : a.query ? 'Clarification requested' : a.currentStage === 'rejected' ? 'Rejected' : 'Open',a.updatedAt])];
  const csv = rows.map(row => row.map(value => {
    const text = String(value ?? '');
    const safe = /^[=+@\-\t\r]/.test(text) ? "'" + text : text;
    return '"' + safe.replaceAll('"','""') + '"';
  }).join(',')).join('\r\n');
  downloadBlob(new Blob(['\uFEFF',csv], {type:'text/csv;charset=utf-8'}),'DHARA-project-report.csv');
}
