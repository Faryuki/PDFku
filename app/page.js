"use client";
import { useState } from "react";
import * as pdf from "../lib/pdf";

const TOOLS = {
  merge: { label: "Gabung", title: "Gabungkan PDF", accept: ".pdf", multi: true, action: "Gabungkan PDF", name: "gabungan.pdf" },
  compress: { label: "Kompres", title: "Kecilkan ukuran PDF", accept: ".pdf", action: "Kompres PDF", name: "kompres.pdf" },
  jpg: { label: "PDF ke JPG", title: "Ubah halaman PDF jadi gambar", accept: ".pdf", action: "Ubah ke JPG", name: "halaman.zip" },
  img: { label: "JPG ke PDF", title: "Ubah gambar jadi PDF", accept: ".jpg,.jpeg,.png", multi: true, action: "Buat PDF", name: "gambar.pdf" },
};
const LEVELS = {
  Ringan: { scale: 2, quality: 0.8 },
  Sedang: { scale: 1.5, quality: 0.65 },
  Kuat: { scale: 1, quality: 0.5 },
};
const size = (n) => (n > 1048576 ? (n / 1048576).toFixed(2) + " MB" : Math.ceil(n / 1024) + " KB");

function Tool({ id }) {
  const t = TOOLS[id];
  const [files, setFiles] = useState([]);
  const [level, setLevel] = useState("Sedang");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");

  const change = (next) => {
    if (result) URL.revokeObjectURL(result.url);
    setResult(null);
    setError("");
    setFiles(next);
  };
  const add = (list) => {
    if (busy) return;
    const ok = [...list].filter((f) => t.accept.split(",").some((x) => f.name.toLowerCase().endsWith(x)));
    if (ok.length) change(t.multi ? [...files, ...ok] : [ok[0]]);
    else setError(`Pilih file berformat ${t.accept}`);
  };
  const move = (i, d) => {
    const next = [...files];
    [next[i], next[i + d]] = [next[i + d], next[i]];
    change(next);
  };
  const run = async () => {
    change(files);
    setBusy(true);
    try {
      const blob =
        id === "merge" ? await pdf.merge(files)
        : id === "compress" ? await pdf.compress(files[0], LEVELS[level])
        : id === "jpg" ? await pdf.pdfToJpg(files[0])
        : await pdf.imagesToPdf(files);
      setResult({ url: URL.createObjectURL(blob), size: blob.size });
    } catch (e) {
      console.error(e);
      setError("File gagal diproses. Pastikan file tidak rusak atau dikunci kata sandi.");
    }
    setBusy(false);
  };

  return (
    <section className="panel">
      <h2>{t.title}</h2>
      <label className="drop" onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); add(e.dataTransfer.files); }}>
        <input type="file" accept={t.accept} multiple={t.multi} disabled={busy} onChange={(e) => { add(e.target.files); e.target.value = ""; }} />
        <strong>Tarik file ke sini</strong>
        <span>atau klik untuk memilih</span>
      </label>
      <ul>
        {files.map((f, i) => (
          <li key={i}>
            <span className="name">{f.name}</span>
            <small>{size(f.size)}</small>
            {t.multi && <button aria-label="Naikkan" disabled={busy || i === 0} onClick={() => move(i, -1)}>↑</button>}
            {t.multi && <button aria-label="Turunkan" disabled={busy || i === files.length - 1} onClick={() => move(i, 1)}>↓</button>}
            <button aria-label="Hapus" disabled={busy} onClick={() => change(files.filter((_, j) => j !== i))}>✕</button>
          </li>
        ))}
      </ul>
      {id === "compress" && (
        <fieldset disabled={busy}>
          <legend>Tingkat kompresi</legend>
          {Object.keys(LEVELS).map((l) => (
            <button key={l} aria-pressed={l === level} onClick={() => { change(files); setLevel(l); }}>{l}</button>
          ))}
          <p>Halaman diubah menjadi gambar, jadi teks tidak bisa lagi diseleksi atau dicari.</p>
        </fieldset>
      )}
      <button className="go" disabled={busy || files.length < (id === "merge" ? 2 : 1)} onClick={run}>
        {busy ? "Memproses…" : t.action}
      </button>
      <div aria-live="polite">
        {error && <p className="error">{error}</p>}
        {result && (
          <div className="done">
            <p>
              Selesai, ukuran {size(result.size)}
              {id === "compress" && (result.size < files[0].size
                ? `, hemat ${Math.round((1 - result.size / files[0].size) * 100)}%`
                : ". Hasilnya tidak lebih kecil, sebaiknya pakai file asli")}
            </p>
            <a href={result.url} download={t.name}>Unduh {t.name}</a>
          </div>
        )}
      </div>
    </section>
  );
}

export default function Home() {
  const [tab, setTab] = useState("merge");
  return (
    <main>
      <header>
        <h1>PDFku</h1>
        <p>File kamu diproses di perangkat ini dan tidak diunggah ke server.</p>
      </header>
      <nav>
        {Object.entries(TOOLS).map(([k, v]) => (
          <button key={k} aria-current={k === tab ? "page" : undefined} onClick={() => setTab(k)}>{v.label}</button>
        ))}
      </nav>
      {Object.keys(TOOLS).map((k) => (
        <div key={k} hidden={k !== tab}><Tool id={k} /></div>
      ))}
    </main>
  );
}
