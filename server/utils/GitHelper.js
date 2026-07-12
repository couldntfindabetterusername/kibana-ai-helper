import 'dotenv/config';
import simpleGit from "simple-git";
import path from "path";
import fs from "fs";
import { log } from "console";

const ZEYT_PATH = process.env.ZEYT_PATH;
const git = simpleGit(ZEYT_PATH);

const cacheFilePathByFileName = new Map();
const cacheLogsByFile = new Map();

// export const getGitDiffs = async (files, timestamp) => {
//     try {
//         const diffs = await Promise.all(
//             files.map(async (file) => {
//                 const {fileName, lineNumber} = file;

//                 try {
//                     const filePath = await getFile(fileName);

//                     // all logs -> filter by date and time -> filter by file (more structured data)
//                     // const logs = await git.log({ file: filePath });
//                     // const commitsWithDiffs = await Promise.all(
//                     //     logs.all.map(async commit => {
//                     //         const diff = await git.show([commit.hash, '--', filePath]);
//                     //         return {
//                     //             ...commit,
//                     //             diff
//                     //         };
//                     //     })
//                     // );

//                     // console.log("------------ commit with diffs ------------ \n\n\n");
//                     // console.log(commitsWithDiffs);


//                     // logs for that particular line-> parse to get log info
//                     let logs = await git.raw(['log', '-p', '-L', `${lineNumber},${lineNumber+1}:${filePath}`]);
//                     console.log("---------- all logs ---------------");
//                     console.log(logs);
                    
//                     const structuredLogs = parseGitLog(logs).filter(commit => new Date(commit.date) < new Date(timestamp));
//                     return {
//                         file: fileName,
//                         logs: structuredLogs
//                     };
//                 } catch (error) {
//                     console.error(`Error processing file ${fileName}:`, error);
//                     return null;
//                 }
//             })
//         )
        
//         return diffs.filter(diff => diff !== null);
//     } catch (error) {
//         throw error;
//     }
// }

export const getFile = async (fileName) => {
    if (cacheFilePathByFileName.has(fileName)) 
        return cacheFilePathByFileName.get(fileName);

    try{
        const res = await git.raw(["ls-files", `*${fileName}`]);
        const path = res.trim().split("\n").at(0);
        cacheFilePathByFileName.set(fileName, path);
        return path;
    } catch (err) {
        console.log(err);   
    }
}

export const getFileContent = async (files) => {
    const CONTEXT_LINES = 100;
    const seen = new Set();

    try {
        const contents = await Promise.all(
            files
                .filter(({ fileName }) => {
                    if (seen.has(fileName)) return false;
                    seen.add(fileName);
                    return true;
                })
                .map(async ({ fileName, lineNumber }) => {
                    try {
                        const filePath = await getFile(fileName);
                        const fullPath = path.join(ZEYT_PATH, filePath);
                        console.log("---file path ", filePath);
                        console.log("---full path ", fullPath);

                        const fileContents = await fs.promises.readFile(fullPath, 'utf8');
                        const lines = fileContents.split('\n');
                        const start = Math.max(0, lineNumber - CONTEXT_LINES - 1);
                        const end = Math.min(lines.length, lineNumber + CONTEXT_LINES);
                        const excerpt = lines.slice(start, end).join('\n');
                        return `// ${fileName} (lines ${start + 1}-${end}):\n${excerpt}`;
                    } catch (error) {
                        console.log("ERROR READING THE FILE: ", fileName);
                        return "";
                    }
                })
        );

        return contents.filter(c => c !== "");
    } catch (error) {
        console.error("Error in getFileContent: ", error);
        throw error;
    }
}

export const getGitDiffs = async (files, timestamp) => {
    try {
        const diffs = await Promise.all(
            files.map(async (file) => {
                const { fileName, lineNumber } = file;

                try {
                    const filePath = await getFile(fileName);
                    let logs;
                    if (cacheLogsByFile.has(filePath)) {
                        logs = cacheLogsByFile.get(filePath);
                    } else{
                        logs = await git.log({ file: filePath });
                        cacheLogsByFile.set(filePath);
                    }

                    const commitsWithDiffs = await Promise.all(
                        logs.all.map(async (commit) => {
                            if (new Date(commit.date) >= new Date(timestamp)) {
                                return null;
                            }

                            const diff = await git.show([commit.hash, '--', filePath]);
                            const isLineAffected = isLineInDiff(diff, lineNumber);

                            if (isLineAffected) {
                                return {
                                    // hash: commit.hash,
                                    date: commit.date,
                                    // authorEmail: commit.author_email,
                                    jira: parseJiraFromMessage(commit.message),
                                    diff: extractDiff(diff),
                                };
                            }
                            return null;
                        })
                    );

                    const filteredCommits = commitsWithDiffs
                        .filter(commit => commit !== null);

                    return {
                        file: fileName,
                        unifiedDiffs: filteredCommits,
                    };
                } catch (error) {
                    console.error(`Error processing file ${fileName}:`, error);
                    return null;
                }
            })
        );

        return processFileLogs(diffs.filter(diff => diff !== null));
    } catch (error) {
        throw error;
    }
};

const isLineInDiff = (diff, lineNumber) => {
    const diffLines = diff.split('\n');
    for (const line of diffLines) {
        if (line.startsWith('@@')) {
            const match = line.match(/@@ -(\d+),(\d+) \+(\d+),(\d+) @@/);
            if (match) {
                const oldStart = parseInt(match[1], 10);
                const oldEnd = oldStart + parseInt(match[2], 10);
                const newStart = parseInt(match[3], 10);
                const newEnd = newStart + parseInt(match[4], 10);
                if (
                    (lineNumber >= oldStart && lineNumber <= oldEnd) ||
                    (lineNumber >= newStart && lineNumber <= newEnd)
                ) {
                    return true;
                }
            }
        }
    }
    return false;
}

const parseJiraFromMessage = (message) => {
    const jiraTicketRegex = /(WFR|RS)-\d+/;
    const match = message.match(jiraTicketRegex);
    return match ? match[0] : "";
}

const extractDiff = (diffText) => {
    const match = diffText.match(/(@@[\s\S]*)/);
    return match ? match[1].trim() : "";
};

const processFileLogs = (fileLogs) => {
    const uniqueDiffs = new Map();

    fileLogs.forEach(file => {
        file.unifiedDiffs.forEach(diff => {
            const key = `${diff.jira}-${diff.diff}`;
            if (!uniqueDiffs.has(key)) {
                uniqueDiffs.set(key, diff);
            }
        });
    });

    return Array.from(uniqueDiffs.values()).sort((a, b) => new Date(b.date) - new Date(a.date));
};


