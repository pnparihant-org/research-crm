import mongoose, { Document, Schema } from "mongoose";

// Generic key/value store for app-wide settings controlled by the Master Admin.
// Currently used for key "disabledTabs" → { user: string[], admin: string[], master_admin: string[] }.
export interface IAppSetting extends Document {
  key: string;
  value: unknown;
  updatedBy?: string | null;
}

const AppSettingSchema = new Schema<IAppSetting>(
  {
    key: { type: String, required: true, unique: true },
    value: { type: Schema.Types.Mixed, default: null },
    updatedBy: { type: String, default: null },
  },
  { timestamps: true }
);

export const AppSetting = mongoose.models.AppSetting ?? mongoose.model<IAppSetting>("AppSetting", AppSettingSchema);
