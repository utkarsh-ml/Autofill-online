"""
QLoRA fine-tuning script for AutoFill AI local models (Qwen2.5-Coder-3B-Instruct / 1.5B-Instruct).
Designed to run on a 6 GB NVIDIA GPU (e.g., RTX 3050 6 GB) using exported autofill_training.jsonl.
"""
import argparse
import os
import torch
from datasets import load_dataset
from peft import LoraConfig
from transformers import AutoModelForCausalLM, AutoTokenizer, BitsAndBytesConfig
from trl import SFTConfig, SFTTrainer


def parse_args():
    p = argparse.ArgumentParser(description="Fine-tune Qwen2.5-Coder with QLoRA on AutoFill AI JSONL data.")
    p.add_argument("--data", default="autofill_training.jsonl", help="Path to exported JSONL training file")
    p.add_argument("--model", default="Qwen/Qwen2.5-Coder-3B-Instruct", help="Base HuggingFace model ID")
    p.add_argument("--out", default="output/lora_hf", help="Output directory for PEFT LoRA adapter")
    p.add_argument("--epochs", type=int, default=3, help="Number of training epochs")
    p.add_argument("--lr", type=float, default=2e-4, help="Learning rate")
    p.add_argument("--max-seq-len", type=int, default=2048, help="Max sequence length (keep <=2048 for 6GB VRAM)")
    return p.parse_args()


def main():
    args = parse_args()
    if not os.path.exists(args.data):
        raise FileNotFoundError(
            f"Training file not found: {args.data}. Export it from AutoFill AI popup -> Local model training & memory -> Export JSONL."
        )

    dataset = load_dataset("json", data_files=args.data, split="train")
    if len(dataset) == 0:
        raise ValueError("Training dataset is empty. Pass at least a few steps in the extension first.")

    tokenizer = AutoTokenizer.from_pretrained(args.model, trust_remote_code=True)
    if tokenizer.pad_token is None:
        tokenizer.pad_token = tokenizer.eos_token

    bnb_config = BitsAndBytesConfig(
        load_in_4bit=True,
        bnb_4bit_quant_type="nf4",
        bnb_4bit_compute_dtype=torch.bfloat16 if torch.cuda.is_bf16_supported() else torch.float16,
        bnb_4bit_use_double_quant=True,
    )

    model = AutoModelForCausalLM.from_pretrained(
        args.model,
        quantization_config=bnb_config,
        device_map="auto",
        trust_remote_code=True,
    )
    model.config.use_cache = False

    lora_config = LoraConfig(
        r=16,
        lora_alpha=32,
        lora_dropout=0.05,
        bias="none",
        task_type="CAUSAL_LM",
        target_modules=["q_proj", "k_proj", "v_proj", "o_proj", "gate_proj", "up_proj", "down_proj"],
    )

    def format_chat(example):
        return {"text": tokenizer.apply_chat_template(example["messages"], tokenize=False)}

    dataset = dataset.map(format_chat, remove_columns=dataset.column_names)

    sft_config = SFTConfig(
        output_dir=args.out,
        num_train_epochs=args.epochs,
        per_device_train_batch_size=1,
        gradient_accumulation_steps=4,
        learning_rate=args.lr,
        fp16=not torch.cuda.is_bf16_supported(),
        bf16=torch.cuda.is_bf16_supported(),
        logging_steps=5,
        save_strategy="epoch",
        optim="paged_adamw_8bit",
        max_seq_length=args.max_seq_len,
        dataset_text_field="text",
        gradient_checkpointing=True,
        report_to="none",
    )

    trainer = SFTTrainer(
        model=model,
        train_dataset=dataset,
        peft_config=lora_config,
        processing_class=tokenizer,
        args=sft_config,
    )
    trainer.train()
    trainer.save_model(args.out)
    tokenizer.save_pretrained(args.out)
    print(f"\nDone! Saved LoRA adapter to: {args.out}")
    print("Next step: convert to GGUF with llama.cpp's convert_lora_to_gguf.py -> train/output/autofill-lora.gguf")


if __name__ == "__main__":
    main()
