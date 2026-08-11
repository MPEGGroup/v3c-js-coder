#!/usr/bin/env python3
'''
Conformance bitstream test script for the generated V3C JS sample stream app.

Downloads conformance bitstreams from ISO standards pages, extracts them
recursively, then runs the generated parse_v3c_sample_stream.js app on each
bitstream file and reports pass/fail results.

Usage:
  python test_conformance_bitstreams.py \
    --conformance-folder /path/to/bitstreams \
    [--parser-script /path/to/app/parse_v3c_sample_stream.js] \
    [--node-binary node]
'''

import argparse
import csv
import logging
import shutil
import subprocess
import sys
import zipfile
from datetime import datetime
from pathlib import Path

import requests


DOWNLOAD_URLS = [
  "https://standards.iso.org/iso-iec/23090/-36/ed-1/en/ISO_IEC%2023090-36%20ed.1%20-%2023090-36-main.zip",
  "https://standards.iso.org/iso-iec/23090/-20/ed-1/en/ISOIEC_23090-20_Ed-1.zip",
  "https://standards.iso.org/iso-iec/23090/-23/ed-2/en/ISO_IEC%20DIS%2023090-23%20ed.2%20-%2029n231521_att1.zip",
  "https://standards.iso.org/iso-iec/23090/-23/ed-2/en/ISO_IEC%20DIS%2023090-23%20ed.2%20-%2029n231521_att2.zip",
  "https://standards.iso.org/iso-iec/23090/-23/ed-1/en/bitstreams/ISO_IEC_23090-23_bitstreams.zip",
]

BITSTREAM_EXTENSIONS = {".bit", ".v3c", ".bin", ".vmesh"}
LOGS_BASE_DIR = Path("logs")
STATUS_PASS = "PASSED"
STATUS_FAIL = "FAILED"

CSV_FIELDS = [
  "bitstream_name",
  "source_folder",
  "bitstream_path",
  "output_text_path",
  "status",
  "exit_code",
  "error_message",
  "timestamp",
]


def default_parser_script() -> Path:
  return Path(__file__).resolve().parents[2] / "app" / "parse_v3c_sample_stream.js"


def setup_logging(run_dir: Path) -> logging.Logger:
  run_dir.mkdir(parents=True, exist_ok=True)

  log_file = run_dir / "test_run.log"

  logger = logging.getLogger("js_conformance_test")
  logger.setLevel(logging.DEBUG)
  logger.handlers.clear()

  formatter = logging.Formatter(
    fmt="%(asctime)s [%(levelname)-8s] %(message)s",
    datefmt="%Y-%m-%dT%H:%M:%S",
  )

  fh = logging.FileHandler(log_file, encoding="utf-8")
  fh.setLevel(logging.DEBUG)
  fh.setFormatter(formatter)
  logger.addHandler(fh)

  ch = logging.StreamHandler(sys.stdout)
  ch.setLevel(logging.INFO)
  ch.setFormatter(formatter)
  logger.addHandler(ch)

  logger.info("Run directory: %s", run_dir)
  logger.info("Log file: %s", log_file)
  return logger


def has_content(folder: Path) -> bool:
  if not folder.exists():
    return False
  return any(folder.rglob("*") if folder.is_dir() else [])


def prompt_download_action(folder: Path, logger: logging.Logger) -> str:
  print()
  print(f"The conformance folder '{folder}' already contains files.")
  print("  [1] Use existing files (skip download)")
  print("  [2] Delete existing files and re-download")
  print()

  while True:
    choice = input("Enter choice [1/2]: ").strip()
    if choice == "1":
      logger.info("User chose to use existing bitstreams.")
      return "use_existing"
    if choice == "2":
      logger.info("User chose to re-download bitstreams.")
      return "re_download"
    print("  Please enter 1 or 2.")


def prompt_empty_folder_action(logger: logging.Logger) -> str:
  print()
  print("The conformance folder is empty.")
  print("  [1] Download conformance bitstreams now")
  print("  [2] Skip download (exit)")
  print()

  while True:
    choice = input("Enter choice [1/2]: ").strip()
    if choice == "1":
      logger.info("User chose to download bitstreams.")
      return "download"
    if choice == "2":
      logger.info("User chose to skip download. Exiting.")
      return "skip"
    print("  Please enter 1 or 2.")


def download_file(url: str, dest_folder: Path, logger: logging.Logger) -> Path | None:
  from urllib.parse import unquote

  filename = unquote(url.split("/")[-1])
  dest_path = dest_folder / filename

  logger.info("Downloading: %s", url)
  try:
    response = requests.get(url, stream=True, timeout=120)
    response.raise_for_status()

    downloaded = 0
    with dest_path.open("wb") as stream:
      for chunk in response.iter_content(chunk_size=1024 * 1024):
        if chunk:
          stream.write(chunk)
          downloaded += len(chunk)

    logger.info("  Saved to: %s (%.1f MB)", dest_path.name, downloaded / (1024 * 1024))
    return dest_path
  except requests.RequestException as exc:
    logger.error("  Download FAILED for %s: %s", url, exc)
    return None


def download_all(urls: list[str], dest_folder: Path, logger: logging.Logger) -> list[Path]:
  dest_folder.mkdir(parents=True, exist_ok=True)
  downloaded: list[Path] = []

  for url in urls:
    path = download_file(url, dest_folder, logger)
    if path is not None:
      downloaded.append(path)

  logger.info("Downloaded %d / %d file(s).", len(downloaded), len(urls))
  return downloaded


def _zip_has_single_root(zf: zipfile.ZipFile) -> bool:
  names = [name for name in zf.namelist() if name]
  if not names:
    return False
  tops = {Path(name).parts[0] for name in names}
  return len(tops) == 1


def recursive_unzip(target_folder: Path, logger: logging.Logger) -> None:
  iteration = 0

  while True:
    iteration += 1
    zip_files = list(target_folder.rglob("*.zip"))

    if not zip_files:
      logger.info("Extraction complete after %d iteration(s). No more zip files found.", iteration - 1)
      break

    logger.info("Extraction iteration %d: found %d zip file(s).", iteration, len(zip_files))

    for zip_path in zip_files:
      logger.info("  Extracting: %s", zip_path.relative_to(target_folder))
      try:
        with zipfile.ZipFile(zip_path, "r") as zf:
          if _zip_has_single_root(zf):
            extract_to = zip_path.parent
          else:
            extract_to = zip_path.parent / zip_path.stem
            extract_to.mkdir(parents=True, exist_ok=True)
            logger.debug("  No root folder detected – extracting into: %s", extract_to.name)
          zf.extractall(extract_to)
        zip_path.unlink()
        logger.debug("  Deleted: %s", zip_path.name)
      except zipfile.BadZipFile as exc:
        logger.error("  Bad zip file %s: %s – skipping.", zip_path.name, exc)
      except Exception as exc:  # noqa: BLE001
        logger.error("  Failed to extract %s: %s – skipping.", zip_path.name, exc)


def purge_folder(folder: Path, logger: logging.Logger) -> None:
  for item in folder.iterdir():
    if item.is_dir():
      shutil.rmtree(item)
      logger.debug("Removed directory: %s", item)
    else:
      item.unlink()
      logger.debug("Removed file: %s", item)
  logger.info("Conformance folder cleared.")


def find_bitstreams(folder: Path, logger: logging.Logger) -> list[Path]:
  found: list[Path] = []

  for ext in BITSTREAM_EXTENSIONS:
    for path in folder.rglob(f"*{ext}"):
      if any(part.startswith(".") for part in path.relative_to(folder).parts):
        logger.debug("Skipping hidden path: %s", path)
        continue
      found.append(path)

  found.sort()
  logger.info("Found %d bitstream file(s) with extensions %s.", len(found), BITSTREAM_EXTENSIONS)
  return found


def _safe_relative_name(bitstream: Path, conformance_folder: Path) -> str:
  try:
    rel = bitstream.relative_to(conformance_folder)
  except ValueError:
    rel = Path(bitstream.name)
  return str(rel).replace("/", "_").replace("\\", "_")


def parser_log_path_for(bitstream: Path, conformance_folder: Path, run_dir: Path) -> Path:
  parser_logs = run_dir / "parser_logs"
  parser_logs.mkdir(parents=True, exist_ok=True)
  return parser_logs / f"{_safe_relative_name(bitstream, conformance_folder)}.log.txt"


def output_text_path_for(bitstream: Path, conformance_folder: Path, run_dir: Path) -> Path:
  generated_outputs = run_dir / "generated_outputs"
  generated_outputs.mkdir(parents=True, exist_ok=True)
  return generated_outputs / f"{_safe_relative_name(bitstream, conformance_folder)}.txt"


def run_parser(
  node_binary: str,
  parser_script: Path,
  bitstream: Path,
  conformance_folder: Path,
  run_dir: Path,
  logger: logging.Logger,
) -> dict:
  timestamp = datetime.now().isoformat(timespec="seconds")
  try:
    source_folder = str(bitstream.parent.relative_to(conformance_folder))
  except ValueError:
    source_folder = str(bitstream.parent)

  output_text_path = output_text_path_for(bitstream, conformance_folder, run_dir)
  parser_log_path = parser_log_path_for(bitstream, conformance_folder, run_dir)
  command = [node_binary, str(parser_script), str(bitstream), str(output_text_path)]

  try:
    result = subprocess.run(
      command,
      capture_output=True,
      text=True,
      timeout=300,
    )

    with parser_log_path.open("w", encoding="utf-8") as stream:
      stream.write(f"Command : {' '.join(command)}\n")
      stream.write(f"Exit code: {result.returncode}\n")
      stream.write("--- stdout ---\n")
      stream.write(result.stdout)
      stream.write("\n--- stderr ---\n")
      stream.write(result.stderr)

    if result.returncode == 0 and output_text_path.is_file():
      status = STATUS_PASS
      error_message = ""
      logger.info("  PASSED: %s", bitstream.name)
    elif result.returncode == 0:
      status = STATUS_FAIL
      error_message = f"Missing output file: {output_text_path}"
      logger.warning("  FAILED: %s (%s)", bitstream.name, error_message)
    else:
      status = STATUS_FAIL
      error_message = result.stderr.strip() or f"Exit code {result.returncode}"
      logger.warning("  FAILED: %s (exit %d) %s", bitstream.name, result.returncode, error_message)

    exit_code = result.returncode
  except subprocess.TimeoutExpired:
    exit_code = -1
    status = STATUS_FAIL
    error_message = "Timeout (300 s)"
    logger.error("  FAILED: %s – timed out after 300 s", bitstream.name)
    with parser_log_path.open("w", encoding="utf-8") as stream:
      stream.write(f"Command : {' '.join(command)}\n")
      stream.write("Exit code: -1 (timeout after 300 s)\n")
  except Exception as exc:  # noqa: BLE001
    exit_code = -1
    status = STATUS_FAIL
    error_message = str(exc)
    logger.error("  FAILED: %s – exception: %s", bitstream.name, exc)
    with parser_log_path.open("w", encoding="utf-8") as stream:
      stream.write(f"Command : {' '.join(command)}\n")
      stream.write(f"Exit code: -1 (exception: {exc})\n")

  return {
    "bitstream_name": bitstream.name,
    "source_folder": source_folder,
    "bitstream_path": str(bitstream),
    "output_text_path": str(output_text_path),
    "status": status,
    "exit_code": exit_code,
    "error_message": error_message,
    "timestamp": timestamp,
  }


def run_all_tests(
  node_binary: str,
  parser_script: Path,
  bitstreams: list[Path],
  conformance_folder: Path,
  run_dir: Path,
  logger: logging.Logger,
) -> list[dict]:
  results: list[dict] = []
  total = len(bitstreams)

  for idx, bitstream in enumerate(bitstreams, start=1):
    logger.info("[%d/%d] %s", idx, total, bitstream.name)
    results.append(run_parser(node_binary, parser_script, bitstream, conformance_folder, run_dir, logger))

  return results


def write_csv_report(results: list[dict], run_dir: Path, logger: logging.Logger) -> Path:
  csv_path = run_dir / "results.csv"

  with csv_path.open("w", newline="", encoding="utf-8") as stream:
    writer = csv.DictWriter(stream, fieldnames=CSV_FIELDS)
    writer.writeheader()
    writer.writerows(results)

  logger.info("CSV report written: %s", csv_path)
  return csv_path


def print_summary(results: list[dict], csv_path: Path) -> None:
  total = len(results)
  passed = sum(1 for result in results if result["status"] == STATUS_PASS)
  failed = total - passed
  rate = (passed / total * 100) if total > 0 else 0.0

  separator = "=" * 60
  print()
  print(separator)
  print("CONFORMANCE TEST SUMMARY")
  print(separator)
  print(f"  Total bitstreams tested : {total}")
  print(f"  Passed                  : {passed}")
  print(f"  Failed                  : {failed}")
  print(f"  Success rate            : {rate:.1f}%")
  print(separator)

  if failed > 0:
    print("\nFailed bitstreams:")
    for result in results:
      if result["status"] == STATUS_FAIL:
        print(f"  - {result['bitstream_name']}")
        if result["error_message"]:
          print(f"      {result['error_message']}")

  print()
  print(f"Full results: {csv_path}")
  print()


def parse_args() -> argparse.Namespace:
  parser = argparse.ArgumentParser(
    description="Download and test V3C conformance bitstreams with the generated JS sample-stream app.",
    formatter_class=argparse.RawDescriptionHelpFormatter,
    epilog=__doc__,
  )
  parser.add_argument(
    "--conformance-folder",
    required=True,
    type=Path,
    metavar="PATH",
    help="Directory where conformance bitstreams are stored / will be downloaded.",
  )
  parser.add_argument(
    "--parser-script",
    type=Path,
    default=default_parser_script(),
    metavar="PATH",
    help="Path to app/parse_v3c_sample_stream.js. Defaults to the generated app in this project.",
  )
  parser.add_argument(
    "--node-binary",
    default="node",
    metavar="PATH_OR_NAME",
    help="Node.js executable or command name. Defaults to 'node'.",
  )
  parser.add_argument(
    "--log-dir",
    type=Path,
    metavar="PATH",
    default=LOGS_BASE_DIR,
    help="Root directory for log output. A timestamped sub-folder will be created inside it. Defaults to 'logs/'.",
  )
  return parser.parse_args()


def main() -> int:
  args = parse_args()
  conformance_folder = args.conformance_folder.resolve()
  parser_script = args.parser_script.resolve()

  timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
  run_dir = args.log_dir.resolve() / f"run_{timestamp}"
  logger = setup_logging(run_dir)

  logger.info("Conformance folder : %s", conformance_folder)
  logger.info("Parser script      : %s", parser_script)
  logger.info("Node binary        : %s", args.node_binary)

  if not parser_script.is_file():
    logger.error("Parser script not found: %s", parser_script)
    return 1

  node_binary = shutil.which(args.node_binary) or args.node_binary
  if shutil.which(node_binary) is None and not Path(node_binary).is_file():
    logger.error("Node binary not found: %s", args.node_binary)
    return 1

  if has_content(conformance_folder):
    action = prompt_download_action(conformance_folder, logger)
    if action == "re_download":
      purge_folder(conformance_folder, logger)
      do_download = True
    else:
      do_download = False
  else:
    action = prompt_empty_folder_action(logger)
    if action == "skip":
      return 0
    do_download = True

  if do_download:
    logger.info("--- Phase 2: Downloading conformance bitstreams ---")
    download_all(DOWNLOAD_URLS, conformance_folder, logger)

    logger.info("--- Phase 2b: Extracting archives recursively ---")
    recursive_unzip(conformance_folder, logger)

  logger.info("--- Phase 3: Discovering bitstream files ---")
  bitstreams = find_bitstreams(conformance_folder, logger)

  if not bitstreams:
    logger.error(
      "No bitstream files found in '%s' with extensions %s.",
      conformance_folder,
      BITSTREAM_EXTENSIONS,
    )
    return 1

  logger.info("--- Phase 4: Running JS parser on %d bitstream(s) ---", len(bitstreams))
  results = run_all_tests(node_binary, parser_script, bitstreams, conformance_folder, run_dir, logger)

  logger.info("--- Phase 5: Generating report ---")
  csv_path = write_csv_report(results, run_dir, logger)
  print_summary(results, csv_path)

  failed_count = sum(1 for result in results if result["status"] == STATUS_FAIL)
  return 1 if failed_count > 0 else 0


if __name__ == "__main__":
  sys.exit(main())
