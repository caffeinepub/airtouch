import type { Principal } from "@icp-sdk/core/principal";
export interface Some<T> {
    __kind__: "Some";
    value: T;
}
export interface None {
    __kind__: "None";
}
export type Option<T> = Some<T> | None;
export interface LogEntry {
    description: string;
    logType: LogType;
    timestamp: Time;
}
export type Time = bigint;
export enum LogType {
    voice = "voice",
    gesture = "gesture"
}
export interface backendInterface {
    addLogEntry(logType: LogType, description: string): Promise<void>;
    getLast50Entries(): Promise<Array<LogEntry>>;
}
