// LogicMojo system design class recordings and notes (the learner's own Google Drive folder "LogicMojo-SD").
// Each session is linked from the Fanout lessons that cover the same topic (LESSONS below), and listed in full
// under Cheatsheets → Class recordings. Links open in Google Drive and need the owner's Google account.
export const FOLDER = 'https://drive.google.com/drive/folders/10bHSleR-kZz5inp3JhKiAU9Kn6A9qm7J';
export const ALL_RECORDINGS = 'https://drive.google.com/drive/folders/1StyPlzLPolVftTexD6SmeojESMYw7DOw';
export const EXTRA = [
  ['System Design Interview (book PDF)', '1MZe8IpH9e0nezAcVKvZTqCPNi9JlTRX1', ['interview-framework', 'napkin-math']],
  ['LLD notes (Narayana)', '1h8Zujm2U4N6CXBMFQAL8WcMUdLYe6iY-', ['lld-interview-framework', 'oop-principles']],
];

// [no, title, date, folder id, files [[kind (v video · n notes · d diagram), label, file id]], Fanout lesson ids]
export const SESSIONS = [
  [1, 'Intro & Timeline of the SD Interview + FR, NFR', '', '15oO_MY6BD8QVOlpNKloQfXs3EAmqlT9u',
    [['v', 'Recording', '19oW5zVDd1P_Wjyc8fQr0CGlDmdA6iuV2'], ['n', 'Notes (PDF)', '1u7SGMcjzLD3XxeZYlVpxhst_ewuIO8sy']],
    ['interview-framework', 'reliability-scalability', 'napkin-math']],
  [2, 'API Gateway + Load Balancer', '28 June', '1F38XeUMRpvu_3b27YnWpov9rMiiCUxoE',
    [['v', 'Recording', '1IY3RzrJCjPhu3pPsbU1o7rO_9hhlLHGL'], ['n', 'Notes (PDF)', '1r1Gr9XBvGFtbmdG9xs_RTCdLmJvFWGnz'], ['n', 'Notes (Word)', '1JYKqe-lUbGdsbrNNHLkp6HtdOoFs4nhd']],
    ['load-balancing', 'lb-algorithms', 'request-journey', 'microservices']],
  [3, 'CAP Theorem, Caching', '', '1aTZ4ngEmpcpXDYYfVApiOtPbzUkk4REO',
    [['v', 'Recording', '1QrkbOdWZR-nJSaiKl-qgbPZkQrpQ_ZMa'], ['n', 'Notes (Word)', '1dJHKLOUX4clvHFkrUFTcXvLhdnnCwn-7']],
    ['linearizability-cap', 'consistency-models', 'caching-basics', 'cache-patterns', 'eviction-policies', 'cache-invalidation']],
  [4, 'Message Queue, DB Locking', '', '1T8R6hNV5wpHM2iBnZp9mrGjDyTATfr86',
    [['v', 'Recording', '1EzfBxI2dhUwEWM4eR69M6t1pvdG4lBVD'], ['n', 'Notes (Word)', '1g-a5HlA9XSCOAEb0b9Q0OWMwpFgVzCi2']],
    ['message-queues', 'log-based-brokers', 'delivery-semantics', 'weak-isolation', 'lost-updates-write-skew']],
  [5, 'SQL, NoSQL DB, Partitioning, Indexing', '', '11LZnULrDqqGi_QTbHHMp4xNugbuUKQkB',
    [['v', 'Recording', '15nKr7Ph3MlyoZMQDDPdykWI0bKCrqHOO'], ['n', 'Notes (Word)', '1gm3RutPBNahk3bo63cJB96gEWFULLgKr']],
    ['data-models', 'access-patterns', 'b-trees', 'partitioning-strategies', 'consistent-hashing', 'partitioned-indexes']],
  [6, 'API Design, REST API, GraphQL, gRPC', '', '1h6AHPbCJ-Sh2JoaAQaxKZ2vfkNLLGe4N',
    [['v', 'Recording', '1AO05H7Js6sQcmbtqXcr8sCchHfPUEWhP'], ['n', 'Notes (Word)', '1tteiOgrRJYGtwc5JKQTA-SP2enZaXBek']],
    ['api-styles', 'encoding-formats']],
  [7, 'Distributed Transactions, Distributed Locking, Service Discovery', '', '1ZTnOepxh196xKtjD6USsc6NBI1vdNzd8',
    [['v', 'Recording', '10QsL0lM1UkbmhcInTXPG6R2Q4oPU-P-N'], ['n', 'Notes (Word)', '1192xHkcr8PUNSVAJYYNcTOFyynfgkJRG']],
    ['distributed-transactions', 'sagas-outbox', 'clocks-ordering', 'request-routing', 'microservices']],
  [8, 'URL Shortening Design', '25 July', '1Vs_7j7XfnfT8ZLM9SAPTgmUq22_AIYKu',
    [['v', 'Recording', '14NFViiRurxu3nHRYaf2NLQkCAFeR_CDU'], ['n', 'Notes (PDF)', '1vuSI6bowhiC7fjV8fIy6fH260y2jXIvz'], ['d', 'Diagram', '1rtLUTgYVVSdS9Dobhv66-NvTZgWUVWSM']],
    ['design-url-shortener', 'design-unique-id', 'unique-ids']],
  [9, 'Messaging Platform App', '', '1YdUNYdTA68RGkx4bmpXEUoRv76FNIxQr',
    [['v', 'Recording', '15OdQ2bqClj758DdZ2s5Z8y0MSuxzpbbe'], ['n', 'Notes (PDF)', '1-skfeXyCZZmBau2irhruM_14sa8gwxP9'], ['d', 'Diagram', '10v7oN-mNKSgJO7GJPzPPxBs3VBM6IIFi']],
    ['design-chat', 'realtime-push']],
  [10, 'Design Twitter', '01 Aug', '18Iq0fle-ayMW_dDq7MtvOmemGYI4P8Jc',
    [['v', 'Recording', '1oXsgC59PKlLVVin5LO1vX7ksgVYV7JMv'], ['n', 'Notes (PDF)', '1OX1MdGnCyGpWndNK9EKXHEmdzlr1-QhP'], ['d', 'Diagram', '1rrS4HM0v0DD5oMuj95cZwOCUecsMwIEO']],
    ['design-news-feed', 'rebalancing-hotspots']],
  [11, 'Design Amazon', '02 Aug', '12HGxfMUeWJbL4-WCtCnAp62H0qM-dZzn',
    [['v', 'Recording', '1DPithxjCWXlQKZaGfYlxQ4G0weDl6ZzG'], ['n', 'Notes (PDF)', '1lZVL7iKP0E82HKDxm6gjQiLxoelTyk_3'], ['d', 'Diagram', '10SlQh4MoE-m8mCL3JduOSk7s0zqrqz6T']],
    ['microservices', 'sagas-outbox', 'design-payment', 'lld-shopping-cart']],
  [12, 'Design Booking.com', '08 Aug', '1Woc5Tc8afAVPFFCJBXL4bIrN8eKSbhVf',
    [['v', 'Recording', '1zYqU8wrlXi9tv0hCrRS02CmfPna1uTec'], ['n', 'Notes (PDF)', '1KCVaDhMJZvxb-3yEu90U8LRyHFA3QnDO'], ['n', 'Class notes (PDF)', '1IXMe82SrVS9omZoRO_mflmK9rqgbMdXe'], ['d', 'Diagram', '14KZ3fBgGAnWbo0ECrHjmk6861IvTY6dQ']],
    ['design-hotel-booking', 'lost-updates-write-skew', 'lld-movie-booking']],
  [13, 'Design Uber', '09 Aug', '1KEpWYJ-TMa91k2ke0sIKP5Rx7YKMFj3g',
    [['v', 'Recording', '157pN76rHyJ1J7aIaOy03fjsoKKGQc3_p'], ['n', 'Notes (PDF)', '1_JhOFaKNIftLv6VS-UpA4qcZ562QC_Q_'], ['d', 'Diagram', '15oQFwSuOOvSTYB41U0txQU3XPaVEy7Vf']],
    ['design-proximity', 'design-nearby-friends', 'design-maps', 'lld-ride-sharing']],
  [14, 'Design ChatGPT', '', '1mKIt8Yk78yEVLcv-mNtXXirKfiO1YPy5',
    [['v', 'Recording', '1u_4yi9mVXNkw7rzkyD-8-9W9JorG3TYw'], ['n', 'Notes (Word)', '11mEMWXctWXFeeJlK-UDUWAxZJ5cwl7UC'], ['d', 'Diagram', '14HdjDpfZB2bxKjA291iRF1BHHFTckL0k']],
    ['design-llm-serving', 'design-llm-gateway', 'design-rag']],
  [15, 'Design YouTube', '16 Aug', '1FaIAhBxfqszRFyiMJ7C1-p5eA_b7Za-q',
    [['v', 'Recording', '1QqlQbrtan7931yuNXRo7lqSHm0PW5J-y'], ['n', 'Notes (PDF)', '1-RmAwULDoMlEENstjYtgCAWfTYnKOeLP'], ['d', 'Diagram', '1C0AHspL2Ii9BZQK0QzhrB0gQHD0O9d0d']],
    ['design-video-platform', 'cdn', 'design-object-storage']],
  [16, 'LLD 1: LLD Approach', '22 Aug', '1iLqePEk2asS3qO3pjW8DDXOgrj_rxVam',
    [['v', 'Recording', '1SL39kC3ZA8yYiB7iC5ni1CRel5xhkBd8'], ['n', 'Notes (PDF)', '1D-kNfnvXDgBuaTR2R41JKAUJU1ISGg3Q'], ['n', 'LLD approach (PDF)', '1OESMDXvsquQZRixOF4RCSeDC6V4e8fmD']],
    ['lld-interview-framework', 'oop-principles', 'solid-principles', 'uml-modelling']],
  [17, 'Design Patterns 1: Creational (Factory, Singleton, Builder, Abstract Factory) + Decorator, Facade', '29 Aug', '1h5Wno48c_4CijGmncIaRIfaXRVCnkgb0',
    [['v', 'Recording', '1soaNZ_f3ELR6YIRgAnvQ-G4MQv9M41cy'], ['n', 'Notes (PDF)', '1Jdki1FT34wLMkgufrOXni01riwPV4TSs']],
    ['creational-patterns', 'structural-patterns']],
  [18, 'Design Patterns 2 & 3: Adapter, Bridge, Proxy + Chain of Responsibility, Command, Iterator, Mediator, Observer', '30 Aug', '1ZX0qX-8zLNcMJqx1mYL7moPuIKaXorDx',
    [['v', 'Recording', '19E2GK1A_ncmKiBuUVaYm3H-O-j_3SK9H'], ['n', 'Patterns 2 notes (PDF)', '11D3hu_FNFmkjRg3smLGrh3ODgfkP0r7B'], ['n', 'Patterns 3 notes (Word)', '1hidD6eDLxlZ474XPKaEnf01q1uFDnwI6']],
    ['structural-patterns', 'behavioral-patterns']],
  [19, 'LLD: Design an Elevator System', '05 Sept', '1q6h5x15y0CxWiI6ZbYL2pWpfe1mr-FO4',
    [['v', 'Recording', '1iGOoy_l41YQnII05vxtQdKbggMlPvJ0D'], ['n', 'Notes (PDF)', '19Km2qCO2LaPd6Otbrdfn7x13NejKnEYK'], ['n', 'Notes (Word)', '1bcIKTjL_V4_KkFafoQaa3CKq3_AjjwEs'], ['d', 'UML diagram', '1EU2MA7_eqaU1NWRTP1eiW411LK8USYZA']],
    ['lld-elevator']],
  [20, 'LLD: Design a Cricinfo System', '', '1P-SQtxo3JBVLJoEIVGSadOS-JudMN9AI',
    [['v', 'Recording', '17CHkDZ7NhiWEMsWtn9zpnhPN55sZENRG'], ['n', 'Notes (Word)', '1CWpwC5ssLH7MTv5KdouJPXkjZs3_n9Tn'], ['d', 'UML diagram', '1eB7CO5_ET7yAc-H0VD9Imq-a9cpreFz4']],
    ['uml-modelling', 'behavioral-patterns', 'lld-pubsub']],
  [21, 'LLD: Design a Parking Lot', '', '1jy0O8KdHK48KC5D9cxDCJM9Wf7ThFyEU',
    [['v', 'Recording', '1tDrt37MgyldzWkO9463Ni-CIlEpqQPz9'], ['n', 'Notes (Word)', '1IG1rjuNqTmB8IkUKlNzqne65S1XOkoI2'], ['d', 'UML diagram', '1_BIwXi8NeEq8MEQ0ZuhtllHxdLnXNVye']],
    ['lld-parking-lot']],
  [22, 'LLD: Library Management System', '', '1ELRCefwVWjA5WY4chvS2FEgAEqmPavAy',
    [['v', 'Recording', '1IEdIBkSpsdxNgguy9qIjNAyPQFN0TcCd'], ['n', 'Notes (Word)', '1ISilxh7AHCTHUZZNA2fixNBkLsWx7uMx'], ['d', 'UML diagram', '1ck8CwpmYOutKDJKPZUJ71_rLBcHydQmo']],
    ['lld-library']],
  [23, 'LLD: Design Stack Overflow', '', '1oYzrkTDF_T46E0lq-Q0Oz96XjFIiGbty',
    [['v', 'Recording', '1tfAQo7OKGLSEpnwAz1vYhRPQLPEVJ6Zb'], ['n', 'Notes (Word)', '1P2IsS5wT3d93vTDP05j7GU5e-KcSESJX'], ['d', 'UML diagram', '18okWqliD6rV4BNyASwh5a52_2aj_BjOy']],
    ['uml-modelling', 'oop-principles']],
];

const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const fileUrl = id => `https://drive.google.com/file/d/${id}/view`;
const folderUrl = id => `https://drive.google.com/drive/folders/${id}`;
const ext = (u, t) => `<a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${esc(t)}</a>`;
const ICON = { v: '🎥', n: '📝', d: '🖼️' };
const files = fs => fs.map(([k, l, id]) => `${ICON[k]} ${ext(fileUrl(id), l)}`).join(' · ');
const head = s => `Class ${s[0]}: ${s[1]}${s[2] ? ` (${s[2]})` : ''}`;
const note = `<p class="note">LogicMojo class recordings and notes in your Google Drive (<a href="${FOLDER}" target="_blank" rel="noopener noreferrer">open the folder</a>). Opens in a new tab; sign in to Google if asked.</p>`;

export const BY_LESSON = {};
SESSIONS.forEach((s, i) => s[5].forEach(id => (BY_LESSON[id] ||= []).push(i)));

// Card shown on each lesson page that a class covers.
export function lessonRecordingsHTML(lessonId) {
  const idx = BY_LESSON[lessonId] || [], extra = EXTRA.filter(e => e[2].includes(lessonId));
  if (!idx.length && !extra.length) return '';
  return `<div class="card learn reswatch"><h3>CLASS RECORDINGS</h3><ul class="res-list">${idx.map(i => { const s = SESSIONS[i]; return `<li><b>${esc(head(s))}</b><span>${files(s[4])} · 📁 ${ext(folderUrl(s[3]), 'Folder')}</span></li>`; }).join('')}${extra.map(([t, id]) => `<li><b>${esc(t)}</b><span>📘 ${ext(fileUrl(id), 'Open')}</span></li>`).join('')}</ul>${note}</div>`;
}

// Full list (Cheatsheets → Class recordings).
export function recordingsGuideHTML(titleOf = id => id) {
  const lessonLinks = ids => ids.map(id => `<a href="#/${id}/1">${esc(titleOf(id))}</a>`).join(' · ');
  return `<p>All ${SESSIONS.length} LogicMojo system design classes, in the order they were taught, with the recording, notes and diagram for each and the Fanout lessons on the same topic. Each of those lessons also shows the class in its <b>Class recordings</b> card.</p>${note}
    <ul><li>📁 ${ext(FOLDER, 'LogicMojo-SD folder (recordings + notes)')}</li><li>📁 ${ext(ALL_RECORDINGS, 'Original recordings folder (from Imp_Links.txt)')}</li>${EXTRA.map(([t, id, ls]) => `<li>📘 ${ext(fileUrl(id), t)} · <small>${lessonLinks(ls)}</small></li>`).join('')}</ul>
    <h3>High-level design (classes 1–15)</h3><ol class="res-guide">${SESSIONS.slice(0, 15).map(s => `<li><b>${esc(s[1])}${s[2] ? ` (${esc(s[2])})` : ''}</b><br>${files(s[4])} · 📁 ${ext(folderUrl(s[3]), 'Folder')}<br><small>In Fanout: ${lessonLinks(s[5])}</small></li>`).join('')}</ol>
    <h3>Low-level design (classes 16–23)</h3><ol start="16" class="res-guide">${SESSIONS.slice(15).map(s => `<li><b>${esc(s[1])}${s[2] ? ` (${esc(s[2])})` : ''}</b><br>${files(s[4])} · 📁 ${ext(folderUrl(s[3]), 'Folder')}<br><small>In Fanout: ${lessonLinks(s[5])}</small></li>`).join('')}</ol>`;
}
