"use client";

import { copy } from "@fleettrust/copy";
import { type CreateVehicle, VEHICLE_TYPE_LABELS, VEHICLE_TYPES } from "@fleettrust/types";
import { type SubmitEvent, useState } from "react";

import { errorMessage } from "@fleettrust/sdk";

import { Button } from "./button";
import { SelectField, TextField } from "./field";
import { Notice } from "./feedback";
import { Icon } from "./icon";
import styles from "./vehicle-form.module.css";

type VehicleType = (typeof VEHICLE_TYPES)[number];

const t = copy.web.vehicles;

const cls = (name: string): string => styles[name] ?? "";

/** Add a vehicle (personal or fleet): only the type is required. */
export function VehicleForm({ onSubmit }: { onSubmit: (vehicle: CreateVehicle) => Promise<void> }) {
  const [vehicleType, setVehicleType] = useState<VehicleType>("car");
  const [nickname, setNickname] = useState("");
  const [make, setMake] = useState("");
  const [model, setModel] = useState("");
  const [year, setYear] = useState("");
  const [registration, setRegistration] = useState("");
  const [vin, setVin] = useState("");
  const [odometer, setOdometer] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const yearNumber = year.trim() === "" ? null : Number(year);
    if (
      yearNumber !== null &&
      (!Number.isInteger(yearNumber) || yearNumber < 1900 || yearNumber > 2100)
    ) {
      setError(t.yearInvalid);
      return;
    }
    const odometerNumber = odometer.trim() === "" ? null : Number(odometer.replace(/[\s,]/g, ""));
    if (
      odometerNumber !== null &&
      (!Number.isInteger(odometerNumber) || odometerNumber < 0 || odometerNumber > 5_000_000)
    ) {
      setError(t.odometerInvalid);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await onSubmit({
        vehicleType,
        nickname: nickname.trim() || null,
        make: make.trim() || null,
        model: model.trim() || null,
        year: yearNumber,
        registration: registration.trim() || null,
        vin: vin.trim() || null,
        odometerKm: odometerNumber,
      });
      setNickname("");
      setMake("");
      setModel("");
      setYear("");
      setRegistration("");
      setVin("");
      setOdometer("");
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className={cls("form")} onSubmit={(event) => void submit(event)} noValidate>
      <div className={cls("fields")}>
        <SelectField
          label={t.type}
          required
          value={vehicleType}
          onChange={(event) => {
            setVehicleType(VEHICLE_TYPES.find((v) => v === event.target.value) ?? "car");
          }}
          options={VEHICLE_TYPES.map((value) => ({ value, label: VEHICLE_TYPE_LABELS[value] }))}
        />
        <TextField
          label={t.nickname}
          maxLength={60}
          value={nickname}
          onChange={(event) => {
            setNickname(event.target.value);
          }}
        />
        <TextField
          label={t.make}
          maxLength={60}
          value={make}
          onChange={(event) => {
            setMake(event.target.value);
          }}
        />
        <TextField
          label={t.model}
          maxLength={60}
          value={model}
          onChange={(event) => {
            setModel(event.target.value);
          }}
        />
        <TextField
          label={t.year}
          inputMode="numeric"
          maxLength={4}
          value={year}
          onChange={(event) => {
            setYear(event.target.value);
          }}
        />
        <TextField
          label={t.registration}
          maxLength={15}
          value={registration}
          onChange={(event) => {
            setRegistration(event.target.value);
          }}
        />
        <TextField
          label={t.vin}
          maxLength={17}
          autoCapitalize="characters"
          value={vin}
          onChange={(event) => {
            setVin(event.target.value);
          }}
        />
        <TextField
          label={t.odometerField}
          inputMode="numeric"
          maxLength={9}
          value={odometer}
          onChange={(event) => {
            setOdometer(event.target.value);
          }}
        />
      </div>
      {error ? (
        <Notice tone="danger" live="assertive">
          <p>{error}</p>
        </Notice>
      ) : null}
      <div className={cls("actions")}>
        <Button type="submit" busy={busy}>
          <Icon name="plus" size={18} />
          {t.add}
        </Button>
      </div>
    </form>
  );
}
