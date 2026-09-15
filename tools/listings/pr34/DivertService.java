package com.example.wh.wcs.divert;

import org.eclipse.milo.opcua.sdk.client.OpcUaClient;
import org.eclipse.milo.opcua.sdk.client.api.subscriptions.UaMonitoredItem;
import org.eclipse.milo.opcua.sdk.client.api.subscriptions.UaSubscription;
import org.eclipse.milo.opcua.stack.core.AttributeId;
import org.eclipse.milo.opcua.stack.core.types.builtin.DataValue;
import org.eclipse.milo.opcua.stack.core.types.builtin.NodeId;
import org.eclipse.milo.opcua.stack.core.types.builtin.QualifiedName;
import org.eclipse.milo.opcua.stack.core.types.builtin.Variant;
import org.eclipse.milo.opcua.stack.core.types.builtin.unsigned.UInteger;
import org.eclipse.milo.opcua.stack.core.types.enumerated.MonitoringMode;
import org.eclipse.milo.opcua.stack.core.types.enumerated.TimestampsToReturn;
import org.eclipse.milo.opcua.stack.core.types.structured.MonitoredItemCreateRequest;
import org.eclipse.milo.opcua.stack.core.types.structured.MonitoringParameters;
import org.eclipse.milo.opcua.stack.core.types.structured.ReadValueId;
import org.springframework.context.SmartLifecycle;
import org.springframework.stereotype.Service;

import java.util.List;

import static org.eclipse.milo.opcua.stack.core.types.builtin.unsigned.Unsigned.uint;

/**
 * The divert decision on the site edge (WCS). The sorter PLC publishes each scan as
 * "parcelSeq|barcode"; this service answers with a chute for that parcelSeq inside a
 * time budget — or not at all. The PLC owns the deadline: if no answer for this
 * parcel is there when it reaches the decision point, it uses its own downloaded
 * sort plan (SorterDivert.st). IT is never in the PLC's timing path.
 */
@Service
public class DivertService implements SmartLifecycle {

    private static final long BUDGET_MS = 60;   // of the 150 ms from scanner to decision point
    private static final NodeId LAST_SCAN = NodeId.parse("ns=3;s=Sorter.Scanner01.LastScan");
    private static final NodeId DECISION = NodeId.parse("ns=3;s=Sorter.Scanner01.WcsDecision");  // ARRAY[0..1] OF UDINT

    private final SortPlanCache sortPlan;   // synced from the cloud WMS while the WAN is up; never fetched per parcel
    private final DivertMetrics metrics;
    private OpcUaClient client;
    private volatile boolean running;

    public DivertService(SortPlanCache sortPlan, DivertMetrics metrics) {
        this.sortPlan = sortPlan;
        this.metrics = metrics;
    }

    @Override
    public void start() {
        try {
            client = OpcUaClient.create("opc.tcp://sorter-plc-01:4840");
            client.connect().get();
            UaSubscription sub = client.getSubscriptionManager().createSubscription(10.0).get();  // publish every 10 ms
            ReadValueId scan = new ReadValueId(LAST_SCAN, AttributeId.Value.uid(), null, QualifiedName.NULL_VALUE);
            MonitoringParameters params = new MonitoringParameters(sub.nextClientHandle(), 5.0, null, uint(16), true);
            MonitoredItemCreateRequest request = new MonitoredItemCreateRequest(scan, MonitoringMode.Reporting, params);
            sub.createMonitoredItems(TimestampsToReturn.Both, List.of(request),
                    (item, index) -> item.setValueConsumer(this::onScan)).get();
            running = true;
        } catch (Exception e) {
            throw new IllegalStateException("cannot reach the sorter PLC", e);
        }
    }

    /** Runs on Milo's subscription thread: an in-memory lookup and one write back, nothing else. */
    private void onScan(UaMonitoredItem item, DataValue value) {
        String raw = (String) value.getValue().getValue();                     // "184233|JD0012345678"
        int bar = raw.indexOf('|');
        long parcelSeq = Long.parseLong(raw.substring(0, bar));
        Integer chute = sortPlan.chuteFor(raw.substring(bar + 1));              // an in-memory map, no network

        if (chute == null) { metrics.unknownBarcode(); return; }                // the PLC uses its own plan or the exception chute
        long ageMs = System.currentTimeMillis() - value.getSourceTime().getJavaTime();  // PLC and edge share the site NTP
        if (ageMs > BUDGET_MS) { metrics.lateAnswer(ageMs); return; }           // a late answer is worse than none

        // sequence number and chute in ONE write: the PLC must never pair a new chute with an old parcel
        Variant pair = new Variant(new UInteger[]{uint(parcelSeq), uint(chute)});
        client.writeValue(DECISION, DataValue.valueOnly(pair))
              .whenComplete((status, err) -> metrics.decided(ageMs, err == null && status.isGood()));
    }

    @Override
    public void stop() {
        running = false;
        try {
            if (client != null) client.disconnect().get();
        } catch (Exception ignored) {
            // shutting down
        }
    }

    @Override
    public boolean isRunning() {
        return running;
    }
}
