import { useState } from "react"

export default function App() {
    const [demo, setDemo] = useState("")
    const [folder, setFolder] = useState("")
    const [files, setFiles] = useState([])
    const [transcripts, setTranscripts] = useState([])
    const [busy, setBusy] = useState(false)
    const [status, setStatus] = useState("Ready.")
    const [toast, setToast] = useState(null)

    function showToast(type, message) {
        setToast({ type, message })
        setTimeout(() => setToast(null), 6000)
    }

    async function chooseDemo() {
        try {
            const picked = await window.caunter.pickDemo()
            if (!picked) return

            setDemo(picked)
            setFiles([])
            setFolder("")
            setTranscripts([])
            setStatus("Demo selected.")
        } catch (err) {
            showToast("error", String(err))
        }
    }

    async function runExtract(path) {
        try {
            setBusy(true)
            setStatus("Extracting voice comms...")
            setFiles([])
            setFolder("")
            setTranscripts([])

            const result = await window.caunter.extract(path)

            setFolder(result.outputFolder)
            setFiles(result.wavs || [])
            setStatus(`Done. ${result.wavs?.length || 0} WAV files extracted.`)
            showToast("success", "Extraction finished.")
        } catch (err) {
            setStatus("Extraction failed.")
            showToast("error", String(err?.message || err))
        } finally {
            setBusy(false)
        }
    }

    async function extract() {
        if (!demo) return
        await runExtract(demo)
    }

    async function openFolder() {
        if (!folder) return
        await window.caunter.openFolder(folder)
    }

    async function transcribe() {
        try {
            if (!folder) return

            setBusy(true)
            setStatus("Transcribing with Whisper...")

            const result = await window.caunter.transcribe(folder)

            setTranscripts(result.transcripts || [])
            setStatus(`Done. ${result.transcripts?.length || 0} transcripts created.`)
            showToast("success", "Transcription finished.")
        } catch (err) {
            setStatus("Transcription failed.")
            showToast(
                "error",
                "Whisper failed. Install Whisper and make sure the `whisper` command works in PowerShell."
            )
        } finally {
            setBusy(false)
        }
    }

    function onDrop(e) {
        e.preventDefault()

        const file = e.dataTransfer.files?.[0]
        const path = file?.path

        if (!path) {
            showToast("error", "Could not read dropped file path.")
            return
        }

        setDemo(path)
        runExtract(path)
    }

    return (
        <div className="page">
            {toast && <div className={`toast ${toast.type}`}>{toast.message}</div>}

            <main className="shell">
                <section className="hero">
                    <div>
                        <div className="badge">v0.2 desktop MVP</div>
                        <h1>CAUNTER</h1>
                        <p>FACEIT demo voice extraction for CS comms.</p>
                    </div>

                    <div className="statusCard">
                        <span className={busy ? "dot pulse" : "dot"} />
                        {status}
                    </div>
                </section>

                <section
                    className="dropzone"
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={onDrop}
                >
                    <div className="dropIcon">🎧</div>
                    <h2>Drop a .dem.zst or .dem file here</h2>
                    <p>CAUNTER will unpack, extract and rename WAVs per player.</p>

                    <div className="actions">
                        <button onClick={chooseDemo} disabled={busy}>
                            Select demo
                        </button>

                        <button onClick={extract} disabled={!demo || busy}>
                            Extract
                        </button>

                        <button onClick={openFolder} disabled={!folder || busy}>
                            Open output folder
                        </button>

                        <button onClick={transcribe} disabled={!folder || busy}>
                            Transcribe with Whisper
                        </button>
                    </div>
                </section>

                <section className="infoGrid">
                    <div className="panel">
                        <h3>Selected demo</h3>
                        <code>{demo || "No file selected yet."}</code>
                    </div>

                    <div className="panel">
                        <h3>Output folder</h3>
                        <code>{folder || "Nothing extracted yet."}</code>
                    </div>
                </section>

                <section className="results">
                    <div className="panel">
                        <h3>WAV files</h3>

                        {files.length === 0 ? (
                            <p className="muted">No WAVs yet.</p>
                        ) : (
                            <div className="fileGrid">
                                {files.map((f) => (
                                    <div className="filePill" key={f}>
                                        {f}
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>

                    <div className="panel">
                        <h3>Transcripts</h3>

                        {transcripts.length === 0 ? (
                            <p className="muted">No transcripts yet.</p>
                        ) : (
                            <div className="fileGrid">
                                {transcripts.map((f) => (
                                    <div className="filePill transcript" key={f}>
                                        {f}
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </section>
            </main>
        </div>
    )
}