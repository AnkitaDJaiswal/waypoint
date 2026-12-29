import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import initSqlJs from 'sql.js/dist/sql-wasm-browser.js';
import wasmUrl from 'sql.js/dist/sql-wasm-browser.wasm?url';
import { answerWith } from '../api';
import '../styles.css';
import { PhoneServer } from './engine/phoneServer';
import { PhoneShelf } from './engine/shelf';
import './phone.css';
import PhoneApp from './screens/PhoneApp';

/**
 * In plain words: starts Waypoint on the iPhone. It opens the database kept on the phone, tells the shared screens
 * to ask the phone (not the Mac) for everything, and keeps the app's files for use without internet.
 */
async function start() {
  const root = createRoot(document.getElementById('root')!);
  try {
    const sql = await initSqlJs({ locateFile: () => wasmUrl });
    const server = await PhoneServer.start(sql, new PhoneShelf());
    answerWith((method, url, body) => server.handle(method, url, body));
    root.render(<StrictMode><PhoneApp server={server} /></StrictMode>);
    navigator.storage?.persist?.().catch(() => false); // asks the phone not to clear our storage
  } catch (e) {
    root.render(<main className="phone-page"><h1>Waypoint</h1><div className="card error">Waypoint couldn't open: {(e as Error).message}</div></main>);
  }
  if (import.meta.env.PROD && 'serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').catch(() => undefined); // it then simply needs internet
  }
}

start();
