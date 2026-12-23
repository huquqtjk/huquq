# Модели хурди ТАСОДУФӢ (бемаъно) — танҳо барои санҷидани он ки муҳаррики AI дар браузер кор мекунад
import numpy as np, gguf, sys
V=300; E=64; H=4; F=128; L=2; rng=np.random.default_rng(1)
w=gguf.GGUFWriter(sys.argv[1],'llama'); w.add_name('tiny-random-test'); w.add_context_length(4096); w.add_embedding_length(E); w.add_block_count(L); w.add_feed_forward_length(F); w.add_head_count(H); w.add_head_count_kv(H); w.add_layer_norm_rms_eps(1e-5); w.add_rope_dimension_count(E//H); w.add_file_type(0)
tok=[b'<unk>',b'<s>',b'</s>']+[f'<0x{i:02X}>'.encode() for i in range(256)]; ty=[2,3,3]+[6]*256
let='абвгдеиклмнопрстуфхчшъэюяқғҳҷӯӣ ,.'; 
for c in let: tok.append(('▁' if c==' ' else c).encode()); ty.append(1)
while len(tok)<V: tok.append(f'та{len(tok)}'.encode()); ty.append(1)
w.add_tokenizer_model('llama'); w.add_token_list(tok); w.add_token_scores([0.0]*V); w.add_token_types(ty); w.add_bos_token_id(1); w.add_eos_token_id(2); w.add_unk_token_id(0)
w.add_chat_template("{% for m in messages %}{{ m['content'] }}\n{% endfor %}")
r=lambda *s:(rng.normal(0,.05,s)).astype(np.float32)
w.add_tensor('token_embd.weight',r(V,E)); o=rng.normal(0,3,(V,E)).astype(np.float32); o[:259]=0; w.add_tensor('output.weight',o); w.add_tensor('output_norm.weight',np.ones(E,np.float32))
for i in range(L):
    for n in 'q','k','v','output': w.add_tensor(f'blk.{i}.attn_{n}.weight',r(E,E))
    for n in 'attn_norm','ffn_norm': w.add_tensor(f'blk.{i}.{n}.weight',np.ones(E,np.float32))
    w.add_tensor(f'blk.{i}.ffn_gate.weight',r(F,E)); w.add_tensor(f'blk.{i}.ffn_up.weight',r(F,E)); w.add_tensor(f'blk.{i}.ffn_down.weight',r(E,F))
w.write_header_to_file(); w.write_kv_data_to_file(); w.write_tensors_to_file(); w.close()
