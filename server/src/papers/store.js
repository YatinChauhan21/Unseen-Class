import mongoose from "mongoose";
import Subject from "../models/Subject.js";
import { getPracticeConnection } from "../mcq/store.js";

const documentSchema = new mongoose.Schema({
  url: { type: String, required: true },
  // Only the uploader returns an asset ID. Links never grant deletion rights.
  assetId: String,
  name: String
}, { _id: false });

const paperSchema = new mongoose.Schema({
  subject: { type: mongoose.Schema.Types.ObjectId, required: true },
  title: { type: String, required: true, maxlength: 150 },
  description: { type: String, maxlength: 500 },
  published: { type: Boolean, default: false },
  paper: { type: documentSchema, required: true },
  answers: { type: documentSchema, default: null }
}, { timestamps: true, optimisticConcurrency: true });
paperSchema.index({subject:1, published:1, createdAt:-1});

export async function getPaperStore() {
  const db = await getPracticeConnection();
  const Paper = db.models.PracticePaper || db.model("PracticePaper", paperSchema, "practice_papers");
  return {
    subject: id => Subject.findById(id).select("name slug").lean(),
    list: (filter = {}) => Paper.find(filter).sort({createdAt:-1}).lean(),
    get: filter => Paper.findOne(filter).lean(),
    create: async values => (await Paper.create(values)).toObject(),
    update: (id, version, values) => Paper.findOneAndUpdate(
      { _id:id, __v:version }, { $set:values, $inc:{__v:1} }, {new:true,runValidators:true}
    ).lean(),
    remove: id => Paper.findByIdAndDelete(id).lean()
  };
}
