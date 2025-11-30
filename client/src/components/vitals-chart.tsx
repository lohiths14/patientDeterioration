import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  ReferenceLine,
  Area,
  ComposedChart,
} from "recharts";
import { format } from "date-fns";
import type { VitalSigns } from "@shared/schema";
import { vitalRanges } from "@shared/schema";

interface VitalsChartProps {
  history: VitalSigns[];
  selectedVital?: string;
}

const vitalColors = {
  heartRate: "#f43f5e",
  bloodPressureSystolic: "#8b5cf6",
  bloodPressureDiastolic: "#a78bfa",
  oxygenSaturation: "#0ea5e9",
  temperature: "#f59e0b",
  respiratoryRate: "#22c55e",
};

const vitalLabels = {
  heartRate: "Heart Rate (bpm)",
  bloodPressure: "Blood Pressure (mmHg)",
  oxygenSaturation: "SpO2 (%)",
  temperature: "Temperature (°C)",
  respiratoryRate: "Respiratory Rate (/min)",
};

export function VitalsChart({ history, selectedVital = "heartRate" }: VitalsChartProps) {
  const chartData = history.map((reading, index) => ({
    time: format(new Date(reading.timestamp), "HH:mm"),
    fullTime: format(new Date(reading.timestamp), "MMM d, HH:mm"),
    heartRate: reading.heartRate,
    bloodPressureSystolic: reading.bloodPressureSystolic,
    bloodPressureDiastolic: reading.bloodPressureDiastolic,
    oxygenSaturation: reading.oxygenSaturation,
    temperature: reading.temperature,
    respiratoryRate: reading.respiratoryRate,
    index,
  }));

  const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      return (
        <div className="bg-popover border border-popover-border rounded-lg p-3 shadow-lg">
          <p className="text-sm font-medium mb-2">{payload[0]?.payload?.fullTime}</p>
          {payload.map((entry: any, index: number) => (
            <div key={index} className="flex items-center gap-2 text-sm">
              <div 
                className="w-2 h-2 rounded-full" 
                style={{ backgroundColor: entry.color }}
              />
              <span className="text-muted-foreground">{entry.name}:</span>
              <span className="font-mono font-medium">{entry.value}</span>
            </div>
          ))}
        </div>
      );
    }
    return null;
  };

  return (
    <Card data-testid="chart-vitals">
      <CardHeader>
        <CardTitle>Vital Signs History</CardTitle>
      </CardHeader>
      <CardContent>
        <Tabs defaultValue="heartRate" className="space-y-4">
          <TabsList className="grid grid-cols-5 w-full">
            <TabsTrigger value="heartRate" data-testid="tab-heart-rate">
              Heart Rate
            </TabsTrigger>
            <TabsTrigger value="bloodPressure" data-testid="tab-blood-pressure">
              Blood Pressure
            </TabsTrigger>
            <TabsTrigger value="oxygenSaturation" data-testid="tab-spo2">
              SpO2
            </TabsTrigger>
            <TabsTrigger value="temperature" data-testid="tab-temperature">
              Temperature
            </TabsTrigger>
            <TabsTrigger value="respiratoryRate" data-testid="tab-resp-rate">
              Resp Rate
            </TabsTrigger>
          </TabsList>

          <TabsContent value="heartRate" className="h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                <XAxis 
                  dataKey="time" 
                  className="text-xs fill-muted-foreground"
                  tick={{ fill: 'hsl(var(--muted-foreground))' }}
                />
                <YAxis 
                  domain={[40, 140]}
                  className="text-xs fill-muted-foreground"
                  tick={{ fill: 'hsl(var(--muted-foreground))' }}
                />
                <Tooltip content={<CustomTooltip />} />
                <ReferenceLine 
                  y={vitalRanges.heartRate.min} 
                  stroke="hsl(var(--muted-foreground))" 
                  strokeDasharray="5 5" 
                  label={{ value: "Min", position: "left", fill: "hsl(var(--muted-foreground))", fontSize: 10 }}
                />
                <ReferenceLine 
                  y={vitalRanges.heartRate.max} 
                  stroke="hsl(var(--muted-foreground))" 
                  strokeDasharray="5 5"
                  label={{ value: "Max", position: "left", fill: "hsl(var(--muted-foreground))", fontSize: 10 }}
                />
                <Area
                  type="monotone"
                  dataKey="heartRate"
                  fill={vitalColors.heartRate}
                  fillOpacity={0.1}
                  stroke="none"
                />
                <Line
                  type="monotone"
                  dataKey="heartRate"
                  stroke={vitalColors.heartRate}
                  strokeWidth={2}
                  dot={{ r: 3, fill: vitalColors.heartRate }}
                  activeDot={{ r: 5 }}
                  name="Heart Rate"
                />
              </ComposedChart>
            </ResponsiveContainer>
          </TabsContent>

          <TabsContent value="bloodPressure" className="h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                <XAxis 
                  dataKey="time"
                  tick={{ fill: 'hsl(var(--muted-foreground))' }}
                />
                <YAxis 
                  domain={[50, 180]}
                  tick={{ fill: 'hsl(var(--muted-foreground))' }}
                />
                <Tooltip content={<CustomTooltip />} />
                <Line
                  type="monotone"
                  dataKey="bloodPressureSystolic"
                  stroke={vitalColors.bloodPressureSystolic}
                  strokeWidth={2}
                  dot={{ r: 3, fill: vitalColors.bloodPressureSystolic }}
                  name="Systolic"
                />
                <Line
                  type="monotone"
                  dataKey="bloodPressureDiastolic"
                  stroke={vitalColors.bloodPressureDiastolic}
                  strokeWidth={2}
                  dot={{ r: 3, fill: vitalColors.bloodPressureDiastolic }}
                  name="Diastolic"
                />
              </ComposedChart>
            </ResponsiveContainer>
          </TabsContent>

          <TabsContent value="oxygenSaturation" className="h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                <XAxis 
                  dataKey="time"
                  tick={{ fill: 'hsl(var(--muted-foreground))' }}
                />
                <YAxis 
                  domain={[85, 100]}
                  tick={{ fill: 'hsl(var(--muted-foreground))' }}
                />
                <Tooltip content={<CustomTooltip />} />
                <ReferenceLine 
                  y={vitalRanges.oxygenSaturation.min} 
                  stroke="hsl(var(--destructive))" 
                  strokeDasharray="5 5"
                  label={{ value: "Critical", position: "left", fill: "hsl(var(--destructive))", fontSize: 10 }}
                />
                <Area
                  type="monotone"
                  dataKey="oxygenSaturation"
                  fill={vitalColors.oxygenSaturation}
                  fillOpacity={0.1}
                  stroke="none"
                />
                <Line
                  type="monotone"
                  dataKey="oxygenSaturation"
                  stroke={vitalColors.oxygenSaturation}
                  strokeWidth={2}
                  dot={{ r: 3, fill: vitalColors.oxygenSaturation }}
                  name="SpO2"
                />
              </ComposedChart>
            </ResponsiveContainer>
          </TabsContent>

          <TabsContent value="temperature" className="h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                <XAxis 
                  dataKey="time"
                  tick={{ fill: 'hsl(var(--muted-foreground))' }}
                />
                <YAxis 
                  domain={[35, 40]}
                  tick={{ fill: 'hsl(var(--muted-foreground))' }}
                />
                <Tooltip content={<CustomTooltip />} />
                <ReferenceLine 
                  y={vitalRanges.temperature.min} 
                  stroke="hsl(var(--muted-foreground))" 
                  strokeDasharray="5 5"
                />
                <ReferenceLine 
                  y={vitalRanges.temperature.max} 
                  stroke="hsl(var(--muted-foreground))" 
                  strokeDasharray="5 5"
                />
                <Area
                  type="monotone"
                  dataKey="temperature"
                  fill={vitalColors.temperature}
                  fillOpacity={0.1}
                  stroke="none"
                />
                <Line
                  type="monotone"
                  dataKey="temperature"
                  stroke={vitalColors.temperature}
                  strokeWidth={2}
                  dot={{ r: 3, fill: vitalColors.temperature }}
                  name="Temperature"
                />
              </ComposedChart>
            </ResponsiveContainer>
          </TabsContent>

          <TabsContent value="respiratoryRate" className="h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                <XAxis 
                  dataKey="time"
                  tick={{ fill: 'hsl(var(--muted-foreground))' }}
                />
                <YAxis 
                  domain={[8, 30]}
                  tick={{ fill: 'hsl(var(--muted-foreground))' }}
                />
                <Tooltip content={<CustomTooltip />} />
                <ReferenceLine 
                  y={vitalRanges.respiratoryRate.min} 
                  stroke="hsl(var(--muted-foreground))" 
                  strokeDasharray="5 5"
                />
                <ReferenceLine 
                  y={vitalRanges.respiratoryRate.max} 
                  stroke="hsl(var(--muted-foreground))" 
                  strokeDasharray="5 5"
                />
                <Area
                  type="monotone"
                  dataKey="respiratoryRate"
                  fill={vitalColors.respiratoryRate}
                  fillOpacity={0.1}
                  stroke="none"
                />
                <Line
                  type="monotone"
                  dataKey="respiratoryRate"
                  stroke={vitalColors.respiratoryRate}
                  strokeWidth={2}
                  dot={{ r: 3, fill: vitalColors.respiratoryRate }}
                  name="Respiratory Rate"
                />
              </ComposedChart>
            </ResponsiveContainer>
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  );
}
