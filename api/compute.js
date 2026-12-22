import { db } from "./activity.js";
import { research } from "../server/research.js";
export default function compute(req, res) {
  return research(db, req, res, true);
}
