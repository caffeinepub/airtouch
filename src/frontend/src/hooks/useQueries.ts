import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { LogType } from "../backend.d";
import { useActor } from "./useActor";

export { LogType };

export function useGetLogs() {
  const { actor, isFetching } = useActor();
  return useQuery({
    queryKey: ["logs"],
    queryFn: async () => {
      if (!actor) return [];
      return actor.getLast50Entries();
    },
    enabled: !!actor && !isFetching,
    refetchInterval: 5000,
  });
}

export function useAddLog() {
  const { actor } = useActor();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      logType,
      description,
    }: {
      logType: LogType;
      description: string;
    }) => {
      if (!actor) return;
      await actor.addLogEntry(logType, description);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["logs"] });
    },
  });
}
