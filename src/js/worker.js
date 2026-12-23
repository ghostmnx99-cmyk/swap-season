import { simMany } from './whatif.js';
self.onmessage = (e) => {
  const { jobs, n, seed } = e.data;
  const out = [];
  jobs.forEach((j, k) =>
    out.push(simMany(j.clubs, j.fx, n, seed, (d) => self.postMessage({ p: (k * n + d) / (jobs.length * n) }), j.zones)),
  );
  self.postMessage({ out });
};
