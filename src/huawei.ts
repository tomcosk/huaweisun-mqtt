/* eslint-disable no-console, spaced-comment */
import { registers, connection } from "./config";
import { clientConneect } from "./helpers";
import ModbusRTU from "modbus-serial";
import * as mqtt from "mqtt";

export async function RUN() {
  console.log("Starting Solar Script (Serial Individual Read Mode)...");
  let clientMqtt = await mqtt.connectAsync({
    host: process.env.MQTT_HOST || "127.0.0.1",
    port: parseInt(process.env.MQTT_PORT as string, 10) || 1883,
    username: process.env.MQTT_USERNAME || undefined,
    password: process.env.MQTT_PASSWORD || undefined,
  });

  clientMqtt.publish(process.env.MQTT_TOPIC_LOG || "solar/log", "solar connected (serial)");

  const client = new ModbusRTU();
  client.setID(connection.mbsId);
  client.setTimeout(5000);

  while (true) {
    try {
      if (!client.isOpen) {
        await clientConneect(client, connection);
      }

      const jsn: Record<string, number> = {};

      // Read each essential register individually with a gap
      const essentialAddrs = [32064, 32080, 32106, 37113, 37119, 37121];

      for (const addr of essentialAddrs) {
        try {
          const data = await client.readHoldingRegisters(addr, 2);
          const reg = registers.find((r) => r.register === addr);
          if (reg) {
            reg.lastValue = data.buffer.readInt32BE(0);
          }
          await new Promise((resolve) => setTimeout(resolve, 500)); // 0.5s gap between registers
        } catch (err: any) {
          console.error(`Read error at ${addr}:`, err.message);
          if (err.message.includes("busy")) {
            await new Promise((resolve) => setTimeout(resolve, 2000));
          }
        }
      }

      // Calculate functional registers
      registers.forEach((reg) => {
        if (reg.func) {
          reg.lastValue = reg.func(registers);
        }
        if (reg.display) {
          jsn[reg.name] = reg.math ? Math.round(reg.lastValue * reg.math * 1000) / 1000 : reg.lastValue;
        }
      });

      clientMqtt.publish(process.env.MQTT_TOPIC || "solar/ATTR", JSON.stringify(jsn));

      if (process.env.CONSOLE_DISPLAY === "true") {
        console.log(`[${new Date().toISOString()}] published essentials:`, JSON.stringify(jsn));
      }
    } catch (e: any) {
      console.error("Main Loop Error:", e.message);
      client.close(() => {});
      await new Promise((resolve) => setTimeout(resolve, 5000));
    }

    await new Promise((resolve) => setTimeout(resolve, 5000)); // Gap between full cycles
  }
}
