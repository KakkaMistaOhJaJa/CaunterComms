const { app, BrowserWindow, ipcMain, dialog, shell } = require("electron")
const path = require("path")
const fs = require("fs")
const { execFile } = require("child_process")

const APP_ROOT = app.isPackaged
    ? path.join(process.resourcesPath, "app.asar.unpacked")
    : path.join(__dirname, "..")

const TOOLS = path.join(APP_ROOT, "tools", "win32-x64")

const CSGOVE = path.join(TOOLS, "csgove.exe")
const SEVEN_ZIP = path.join(TOOLS, "7z.exe")

const WHISPER_DIR = path.join(TOOLS, "whisper")
const WHISPER = path.join(WHISPER_DIR, "whisper.exe")

const WHISPER_MODEL = path.join(
    WHISPER_DIR,
    "models",
    "ggml-small.bin"
)

function createWindow() {
    const win = new BrowserWindow({
        width: 1500,
        height: 950,
        minWidth: 1050,
        minHeight: 720,
        backgroundColor: "#020617",
        webPreferences: {
            preload: path.join(__dirname, "preload.js")
        }
    })

    if (app.isPackaged) {
        win.loadFile(
            path.join(
                app.getAppPath(),
                "build",
                "index.html"
            )
        )
    }
    else {
        win.loadURL(
            "http://localhost:5173"
        )
    }
}

function runExe(
    exe,
    args,
    options = {}
) {
    return new Promise(
        (
            resolve,
            reject
        ) => {

            execFile(
                exe,
                args,
                options,

                (
                    error,
                    stdout,
                    stderr
                ) => {

                    if (error) {

                        reject(
                            new Error(
                                stderr ||
                                stdout ||
                                error.message
                            )
                        )

                        return
                    }

                    resolve()
                }
            )
        }
    )
}

function safeFilename(name) {
    return name
        .replace(
            /[\\/:*?"<>|]/g,
            "_"
        )
        .trim() || "unknown"
}

function cleanPlayerName(wavName) {

    let stem =
        path
            .parse(
                wavName
            )
            .name

    stem =
        stem.replace(
            /_7656\d+$/,
            ""
        )

    const parts =
        stem.split("_")

    const player =
        parts.length > 1

            ?

            parts
                .slice(1)
                .join("_")

            :

            stem

    return safeFilename(
        player
    )
}

function renameWavs(
    outputFolder
) {

    const wavs =
        fs
            .readdirSync(
                outputFolder
            )
            .filter(
                f =>
                    f
                        .toLowerCase()
                        .endsWith(".wav")
            )

    const renamed = []

    for (
        const wav
        of wavs
        ) {

        const oldPath =
            path.join(
                outputFolder,
                wav
            )

        const player =
            cleanPlayerName(
                wav
            )

        let targetName =
            `${player}.wav`

        let targetPath =
            path.join(
                outputFolder,
                targetName
            )

        let counter = 2

        while (

            fs.existsSync(
                targetPath
            )

            &&

            targetPath !== oldPath

            ) {

            targetName =
                `${player}_${counter}.wav`

            targetPath =
                path.join(
                    outputFolder,
                    targetName
                )

            counter++
        }

        if (
            oldPath !== targetPath
        ) {

            fs.renameSync(
                oldPath,
                targetPath
            )
        }

        renamed.push(
            targetName
        )
    }

    return renamed.sort()
}

ipcMain.handle(
    "pick-demo",

    async () => {

        const result =
            await dialog.showOpenDialog({

                properties: [
                    "openFile"
                ],

                filters: [
                    {
                        name: "CS demos",

                        extensions: [
                            "dem",
                            "zst"
                        ]
                    }
                ]
            })

        if (
            result.canceled
        ) {
            return null
        }

        return result.filePaths[0]
    }
)

ipcMain.handle(
    "extract",

    async (
        _,
        demoPath
    ) => {

        const baseOutput =
            path.join(

                process
                    .env
                    .USERPROFILE,

                "Documents",

                "CAUNTER"
            )

        fs.mkdirSync(
            baseOutput,
            {
                recursive: true
            }
        )

        let actualDemoPath =
            demoPath

        if (
            demoPath
                .toLowerCase()
                .endsWith(
                    ".dem.zst"
                )
        ) {

            const workFolder =
                path.join(
                    baseOutput,
                    "_work"
                )

            fs.mkdirSync(
                workFolder,
                {
                    recursive: true
                }
            )

            await runExe(

                SEVEN_ZIP,

                [
                    "e",
                    "-y",
                    `-o${workFolder}`,
                    demoPath
                ],

                {
                    cwd: TOOLS
                }
            )

            actualDemoPath =
                path.join(

                    workFolder,

                    path
                        .basename(
                            demoPath
                        )
                        .replace(
                            ".zst",
                            ""
                        )
                )
        }

        const outputFolder =
            path.join(

                baseOutput,

                path
                    .parse(
                        actualDemoPath
                    )
                    .name
            )

        fs.rmSync(
            outputFolder,
            {
                recursive: true,
                force: true
            }
        )

        fs.mkdirSync(
            outputFolder,
            {
                recursive: true
            }
        )

        await runExe(

            CSGOVE,

            [
                "-output",
                outputFolder,
                actualDemoPath
            ],

            {
                cwd: TOOLS
            }
        )

        const wavs =
            renameWavs(
                outputFolder
            )

        return {
            outputFolder,
            wavs
        }
    }
)

ipcMain.handle(
    "open-folder",

    async (
        _,
        folder
    ) => {

        await shell.openPath(
            folder
        )
    }
)

ipcMain.handle(
    "transcribe",

    async (
        _,
        folder
    ) => {

        const wavs =
            fs
                .readdirSync(
                    folder
                )
                .filter(
                    f =>
                        f
                            .endsWith(
                                ".wav"
                            )
                )

        const transcripts = []

        for (
            const wav
            of wavs
            ) {

            const wavPath =
                path.join(
                    folder,
                    wav
                )

            const outBase =
                path.join(

                    folder,

                    path
                        .parse(
                            wav
                        )
                        .name
                )

            await runExe(

                WHISPER,

                [
                    "-m",
                    WHISPER_MODEL,

                    "-f",
                    wavPath,

                    "-osrt",
                    "-ovtt",

                    "-of",
                    outBase
                ],

                {
                    cwd: WHISPER_DIR
                }
            )

            transcripts.push(`${path.parse(wav).name}.srt`)
        }

        return {
            transcripts
        }
    }
)

app
    .whenReady()
    .then(
        createWindow
    )

app.on(
    "window-all-closed",

    () => {

        if (
            process.platform !== "darwin"
        ) {

            app.quit()
        }
    }
)