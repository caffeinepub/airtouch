import Time "mo:core/Time";
import Map "mo:core/Map";
import Array "mo:core/Array";
import Runtime "mo:core/Runtime";

actor {
  type LogType = {
    #gesture;
    #voice;
  };

  type LogEntry = {
    logType : LogType;
    description : Text;
    timestamp : Time.Time;
  };

  var entryCounter = 0;
  let logEntries = Map.empty<Nat, LogEntry>();

  public shared ({ caller }) func addLogEntry(logType : LogType, description : Text) : async () {
    let newEntry : LogEntry = {
      logType;
      description;
      timestamp = Time.now();
    };

    logEntries.add(entryCounter, newEntry);
    entryCounter += 1;
  };

  public query ({ caller }) func getLast50Entries() : async [LogEntry] {
    let entriesArray = logEntries.values().toArray();
    let count = entriesArray.size();
    if (count == 0) { Runtime.trap("No entries found") };
    if (count <= 50) { return entriesArray };
    entriesArray.sliceToArray(0, 50);
  };
};
