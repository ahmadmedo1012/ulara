// r381: LOCAL-only TCP proxy that adds a fixed one-way delay between the backend and the
// embedded Postgres, so sequential round trips cost what they cost against a remote DB.
// Usage: node pg-latency-proxy.mjs <listenPort> <targetPort> <oneWayMs>
import net from 'node:net';
const [listen, target, ms] = [Number(process.argv[2]), Number(process.argv[3]), Number(process.argv[4])];
net.createServer((c) => {
  const u = net.connect(target, '127.0.0.1');
  const pipe = (from, to) => from.on('data', (d) => setTimeout(() => to.writable && to.write(d), ms));
  pipe(c, u); pipe(u, c);
  c.on('close', () => u.destroy()); u.on('close', () => c.destroy());
  c.on('error', () => {}); u.on('error', () => {});
}).listen(listen, '127.0.0.1');
