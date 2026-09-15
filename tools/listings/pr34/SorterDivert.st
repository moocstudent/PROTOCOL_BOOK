(* SorterDivert — called every cycle of a 10 ms PLC task.
   The WCS may answer; the PLC decides. Each parcel is tracked by encoder distance
   from the scanner to the decision point. When it arrives there, the PLC uses the
   WCS answer only if it was written for THIS parcel, otherwise its own sort plan
   (pushed by the WCS while it was reachable), otherwise the exception chute.
   Alongside, the PLC publishes LastScan := 'seq|barcode' over OPC UA for the WCS. *)
FUNCTION_BLOCK SorterDivert
VAR_INPUT
    ScanDone        : BOOL;                    (* scanner reports a completed read *)
    ScanRoute       : UINT;                    (* route code the scanner decoded from the barcode, 0..1023 *)
    EncoderMm       : UDINT;                   (* belt position in millimetres *)
    WcsDecision     : ARRAY[0..1] OF UDINT;    (* [0] parcel seq, [1] chute: written by the edge WCS in ONE write *)
END_VAR
VAR_OUTPUT
    DivertChute     : UINT;                    (* chute for the parcel now at the decision point *)
    DivertFire      : BOOL;                    (* one-cycle pulse: fire the diverter for DivertChute *)
    Source          : INT;                     (* 1 = WCS, 2 = PLC sort plan, 3 = exception chute *)
    ScanSeq         : UDINT;                   (* sequence assigned to the latest scan *)
END_VAR
VAR CONSTANT
    DECISION_MM     : UDINT := 300;            (* scanner to decision point: 0.3 m at 2 m/s = 150 ms *)
    EXCEPTION_CHUTE : UINT := 240;
    QLEN            : INT := 16;
END_VAR
VAR RETAIN
    Plan            : ARRAY[0..1023] OF UINT;  (* route code → chute, pushed by the WCS; 0 = unknown; survives power loss *)
END_VAR
VAR
    rScan           : R_TRIG;
    NextSeq         : UDINT := 1;
    QSeq            : ARRAY[0..15] OF UDINT;
    QRoute          : ARRAY[0..15] OF UINT;
    QMm             : ARRAY[0..15] OF UDINT;
    Head            : INT := 0;
    Tail            : INT := 0;
END_VAR

rScan(CLK := ScanDone);
IF rScan.Q THEN                                         (* enqueue the parcel just scanned *)
    QSeq[Tail] := NextSeq;
    QRoute[Tail] := ScanRoute;
    QMm[Tail] := EncoderMm;
    ScanSeq := NextSeq;
    Tail := (Tail + 1) MOD QLEN;
    NextSeq := NextSeq + 1;
END_IF

DivertFire := FALSE;
IF Head <> Tail THEN
    IF EncoderMm - QMm[Head] >= DECISION_MM THEN        (* the oldest parcel has reached the decision point *)
        IF WcsDecision[0] = QSeq[Head] AND WcsDecision[1] > 0 THEN
            DivertChute := UDINT_TO_UINT(WcsDecision[1]);
            Source := 1;                                 (* the WCS answered in time *)
        ELSIF Plan[QRoute[Head] MOD 1024] > 0 THEN
            DivertChute := Plan[QRoute[Head] MOD 1024];
            Source := 2;                                 (* no answer in time: the PLC's own sort plan *)
        ELSE
            DivertChute := EXCEPTION_CHUTE;
            Source := 3;                                 (* unknown route *)
        END_IF
        DivertFire := TRUE;
        Head := (Head + 1) MOD QLEN;
    END_IF
END_IF
END_FUNCTION_BLOCK
