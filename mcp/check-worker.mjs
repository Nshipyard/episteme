// Only one question and the source enter this context. No other reviews.
import { parentPort, workerData } from "node:worker_threads";
import { assess } from "../public/connector.mjs";
parentPort.postMessage(await assess(workerData, undefined, true));
