"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PageHeader } from "@/components/dashboard/page-header";
import { EtaPredictor } from "@/components/ai/eta-predictor";
import { AnomalyList } from "@/components/ai/anomaly-list";
import { RouteOptimization } from "@/components/ai/route-optimization";
import { Brain, RefreshCw, ScanSearch, TrendingUp } from "lucide-react";
import { toast } from "sonner";

export function AiInsights() {
  const [tab, setTab] = useState("eta");

  function handleRefresh() {
    // Force reload by toggling state — children use react-query cache, so we
    // just reload the page to refetch everything.
    toast.info("Memuat ulang data AI...");
    setTimeout(() => window.location.reload(), 600);
  }

  return (
    <>
      <PageHeader
        title="AI Insights"
        description="Prediksi ETA & deteksi anomali menggunakan machine learning"
        breadcrumbs={[{ label: "Dashboard", href: "/dashboard" }, { label: "AI Insights" }]}
        actions={
          <Button variant="outline" size="sm" onClick={handleRefresh}>
            <RefreshCw className="mr-2 size-4" />
            Refresh
          </Button>
        }
      />

      <Tabs value={tab} onValueChange={setTab} className="space-y-6">
        <TabsList className="grid w-full grid-cols-3 sm:w-auto">
          <TabsTrigger value="eta">
            <Brain className="mr-1.5 size-4" />
            <span className="hidden sm:inline">ETA Prediction</span>
            <span className="sm:hidden">ETA</span>
          </TabsTrigger>
          <TabsTrigger value="anomaly">
            <ScanSearch className="mr-1.5 size-4" />
            <span className="hidden sm:inline">Anomaly Detection</span>
            <span className="sm:hidden">Anomaly</span>
          </TabsTrigger>
          <TabsTrigger value="routes">
            <TrendingUp className="mr-1.5 size-4" />
            <span className="hidden sm:inline">Route Optimization</span>
            <span className="sm:hidden">Routes</span>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="eta" className="mt-0">
          <EtaPredictor />
        </TabsContent>

        <TabsContent value="anomaly" className="mt-0">
          <AnomalyList />
        </TabsContent>

        <TabsContent value="routes" className="mt-0">
          <RouteOptimization />
        </TabsContent>
      </Tabs>
    </>
  );
}
