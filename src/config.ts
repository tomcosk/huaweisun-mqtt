import { totalConsumption } from "./helpers";
import dotenv from "dotenv";

dotenv.config();

export interface IModbusConnection {
  mbsId: number;
  mbsPort: number;
  mbsHost: string;
  mbsScan: number;
  mbsTimeout: number;
}

export const connection: IModbusConnection = {
  mbsId: parseInt(process.env.MODBUS_ID as string, 10) || 1,
  mbsPort: parseInt(process.env.MODBUS_PORT as string, 10) || 502,
  mbsHost: process.env.MODBUS_HOST || "127.0.0.1",
  mbsScan: parseInt(process.env.MODBUS_SCAN as string, 10) || 100,
  mbsTimeout: parseInt(process.env.MODBUS_TIMEPUT as string, 10) || 5000,
};

export interface IRegister {
  name: string;
  register?: number;
  length?: number;
  lastValue: number;
  display: boolean;
  type?: string;
  unit?: string;
  negative?: string;
  positive?: string;
  func?: (registers: IRegister[]) => number;
  displayUnit?: string;
  math?: number;
}

export interface IRegisters extends Array<IRegister> {}

export const registers: IRegisters = [
  {
    name: "grid",
    type: "grid",
    register: 37113,
    length: 2,
    lastValue: 0,
    unit: "W",
    displayUnit: "kW",
    display: true,
    negative: "Export to Grid",
    positive: "Import from Grid",
    math: -0.001, // HA Standard: Plus = Import, Minus = Export
  },
  {
    name: "active power",
    type: "solar",
    register: 32080,
    length: 2,
    lastValue: 0,
    unit: "W",
    displayUnit: "kW",
    math: 0.001,
    display: true,
  },
  {
    name: "input power",
    type: "solar",
    register: 32064,
    length: 2,
    lastValue: 0,
    unit: "W",
    displayUnit: "kW",
    display: true,
    math: 0.001,
  },
  {
    name: "Acumulated Yield energy",
    type: "accumulatedSolar",
    register: 32106,
    length: 2,
    display: true,
    lastValue: 0,
    unit: "kWh",
    displayUnit: "kWh",
    math: 0.01,
  },
  {
    name: "Grid Export Energy",
    type: "accumulatedExport",
    register: 37119,
    length: 2,
    display: true,
    lastValue: 0,
    unit: "kWh",
    displayUnit: "kWh",
    math: 0.01,
  },
  {
    name: "Grid Import Energy",
    type: "accumulatedImport",
    register: 37121,
    length: 2,
    display: true,
    lastValue: 0,
    unit: "kWh",
    displayUnit: "kWh",
    math: 0.01,
  },
  {
    name: "Total house energy consumption",
    lastValue: 0,
    type: "func",
    func: (regs: any) => {
      const solar = regs.find((r: any) => r.type === "accumulatedSolar")?.lastValue || 0;
      const exportE = regs.find((r: any) => r.type === "accumulatedExport")?.lastValue || 0;
      const importE = regs.find((r: any) => r.type === "accumulatedImport")?.lastValue || 0;
      return (solar - exportE) + importE;
    },
    displayUnit: "kWh",
    display: true,
    math: 0.01,
  },
  {
    name: "Total house consumption",
    lastValue: 0,
    type: "func",
    func: (regs: any) => {
      const activePower = regs.find((r: any) => r.name === "active power")?.lastValue || 0;
      const gridPower = regs.find((r: any) => r.name === "grid")?.lastValue || 0;
      // Grid is now HA-Standard: Positive = Import, Negative = Export
      // activePower is positive Inverter output (kW after math 0.001)
      // formula: House = Inverter - NetGrid (where NetGrid is Export)
      // Since our 'grid' register is now inverted by math -0.001:
      // If Exporting 1.5kW, register is +1.5, math -0.001 makes it -1.5kW.
      // House = 2.1 (Inverter) + (-1.5) (Grid) = 0.6kW.
      return (activePower * 0.001) + (gridPower * -0.001);
    },
    displayUnit: "kW",
    display: true,
    math: 1,
  },
];
