// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
// AiDiy の公開利用条件は LICENSE を参照。
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {GenerateContentResponse, type GenerateContentParameters, type CountTokensParameters} from '@google/genai';
import type {ContentGenerator} from '../core/contentGenerator.js';
import type {Config} from '../config/config.js';
import {activeAiDiyGoogleProvider,aidiyGeminiRoot,aidiyGeminiReadOnly} from './routes.js';

export async function createAiDiyProviderGenerator(config: Config): Promise<ContentGenerator> {
  const root=aidiyGeminiRoot()!;
  const moduleUrl=pathToFileURL(join(root,'command_gemini/aidiy/pi-runtime.mjs')).href;
  const {createPiRuntime}=await import(moduleUrl);
  const runtime=await createPiRuntime(root);
  const generate=async(request:GenerateContentParameters):Promise<GenerateContentResponse>=>{
    const provider=activeAiDiyGoogleProvider()!;
    const model=config.getModel();
    const id=`${provider}/${model}`;
    const effort=process.env['AIDIY_GEMINI_EFFORT_MODEL']===id?process.env['AIDIY_GEMINI_EFFORT']:undefined;
    const result=await runtime.generate(request,{provider,model,project:config.getTargetDir(),
      allowCli:config.getApprovalMode()==='yolo'&&!aidiyGeminiReadOnly(),
      reasoning:effort});
    return Object.assign(new GenerateContentResponse(),result);
  };
  return {
    generateContent:generate,
    async generateContentStream(request) {
      return (async function*(){yield await generate(request);})();
    },
    async countTokens(request:CountTokensParameters) {
      // 別ベンダーへトークン計測を送信しない。UTF-8 バイト数による保守的なローカル概算。
      const text=JSON.stringify(request.contents??'');
      const totalTokens=Buffer.byteLength(text,'utf8');
      return {totalTokens};
    },
    async embedContent(){throw Error('このモデル経路では埋め込みを利用できません。');},
  };
}
