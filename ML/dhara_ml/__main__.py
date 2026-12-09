import argparse
import json
from pathlib import Path

from .data import load_csv
from .examples import write_examples
from .models.catalog import TASKS
from .training import load_model, predict, save, train


def main():
    parser = argparse.ArgumentParser(description="DHARA offline model tools")
    sub = parser.add_subparsers(dest="command", required=True)
    examples = sub.add_parser("make-examples")
    examples.add_argument("--out", type=Path, required=True)
    fit = sub.add_parser("train")
    fit.add_argument("task", choices=TASKS)
    fit.add_argument("--data", type=Path, required=True)
    fit.add_argument("--out", type=Path, required=True)
    score = sub.add_parser("predict")
    score.add_argument("--model", type=Path, required=True)
    score.add_argument("--data", type=Path, required=True)
    args = parser.parse_args()
    try:
        if args.command == "make-examples":
            write_examples(args.out)
            print(f"Wrote input files for {len(TASKS)} tasks to {args.out}")
        elif args.command == "train":
            model = train(args.task, load_csv(args.data))
            save(model, args.out)
            print(json.dumps(model["report"], indent=2))
        else:
            rows = load_csv(args.data)
            results = predict(load_model(args.model), rows)
            for i, (row, result) in enumerate(zip(rows, results), start=1):
                print(json.dumps({"row": i, "project_id": row.get("project_id"), **result}))
    except (ValueError, OSError, EOFError) as error:
        parser.exit(2, f"{parser.prog}: {error}\n")


if __name__ == "__main__":
    main()
