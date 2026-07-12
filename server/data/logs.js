export const logs = [
    {
        "_index": "wfr-2025.06",
        "_type": "doc",
        "_id": "i7Tk3JQBfOxlJmvEdzUv",
        "_version": 1,
        "_score": null,
        "_source": {
            "pod.num": 2,
            "artifact.version": "r97.95.22a4f30e263",
            "class": "zeyt.log.impl.DefaultLogger",
            "logger_name": "zeyt.program.task.Task_ReportEmailer",
            "beat": {
                "version": "6.8.23",
                "hostname": "w01p01wf02-mw07",
                "name": "w01p01wf02-mw07"
            },
            "mdc": {
                "task": {
                    "type": "REPORT_EMAILER",
                    "name": "REPORT_EMAILER",
                    "id": "54529"
                }
            },
            "offset": 367513,
            "exception": {
                "digest": "421e6ae3f060d8f963d68a1c86134c53",
                "stacktrace": "java.lang.NullPointerException: null\n\tat zeyt.program.task.Task_ReportEmailer.run(Task_ReportEmailer.java:186)\n\tat zeyt.program.task.Task_ReportEmailer.execute(Task_ReportEmailer.java:77)\n\tat zeyt.program.xschedule.TaTask.execute(TaTask.java:155)\n\tat zeyt.program.xschedule.executor.TaskExecutor_Impl.executeTask(TaskExecutor_Impl.java:58)\n\tat zeyt.program.xschedule.executor.TaskExecutor_Impl.execute(TaskExecutor_Impl.java:36)\n\tat zeyt.program.xschedule.executor.TaskExecutor_Impl_Lock.execute(TaskExecutor_Impl_Lock.java:60)\n\tat zeyt.program.xschedule.executor.TaskExecutors.lambda$async$0(TaskExecutors.java:38)\n\t... suppressed 5 lines",
                "exception_class": "java.lang.NullPointerException",
                "digest_lines": 14
            },
            "log": {
                "file": {
                    "path": "D:\\logs\\wfr\\app.2025-02-06-15.log"
                }
            },
            "message": "",
            "pod.region": "US",
            "env.id": "US-2-PROD",
            "ndc": "",
            "pod.subdomain_prefix": "secure2",
            "source": "D:\\logs\\wfr\\app.2025-02-06-15.log",
            "line_number": 125,
            "thread_name": "TaskExecutor-2",
            "product": "wfr",
            "tags": [
                "beats_input_codec_plain_applied"
            ],
            "file": "DefaultLogger.java",
            "method": "error",
            "level": "ERROR",
            "pod.release_version": "v97",
            "source_host": "w01p01wf02-mw07",
            "@version": 3,
            "@timestamp": "2025-02-06T20:12:21.418Z",
            "trace_id": "1914482829386392034"
        }
    }
]


