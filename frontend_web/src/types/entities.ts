// -*- coding: utf-8 -*-

// -------------------------------------------------------------------------
// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
// Licensed under "AiDiy 公開利用ライセンス v1.1".
// Commercial use requires prior written consent from all copyright holders.
// See LICENSE for full terms. Thank you for keeping the rules.
// https://github.com/monjyu1101/AiDiy2027
// -------------------------------------------------------------------------

import type { AuditFields } from './common'

/**
 * CRITICAL: All ID fields are STRING type, not number!
 * バックエンドは文字列でIDを返します: {"権限ID": "1", "利用者ID": "USR001"}
 */

// ==================== C系（共通・管理） ====================

/**
 * C権限（権限マスタ）
 */
export interface C権限 extends AuditFields {
  権限ID: string  // STRING, not number!
  権限名: string
  権限備考: string | null
  有効: boolean
}

/**
 * C利用者（利用者マスタ）
 */
export interface C利用者 extends AuditFields {
  利用者ID: string  // STRING, not number!
  利用者名: string
  パスワード: string
  権限ID: string    // STRING, not number!
  利用者備考: string | null
  有効: boolean
}

/**
 * C採番（採番管理）
 */
export interface C採番 extends AuditFields {
  採番ID: string
  最終採番値: number
  採番備考: string | null
  有効: boolean
}

// ==================== M系（マスタ） ====================

/**
 * M車両（車両マスタ）
 */
export interface M車両 extends AuditFields {
  車両ID: string
  車両名: string
  車両備考: string | null
  有効: boolean
}

/**
 * M生産工程（生産工程マスタ）
 */
export interface M生産工程 extends AuditFields {
  生産工程ID: string
  生産工程名: string
  生産工程備考: string | null
  有効: boolean
}

/**
 * M商品分類（商品分類マスタ）
 */
export interface M商品分類 extends AuditFields {
  商品分類ID: string
  商品分類名: string
  商品分類備考: string | null
  有効: boolean
}

/**
 * M取引先分類（取引先分類マスタ）
 */
export interface M取引先分類 extends AuditFields {
  取引先分類ID: string
  取引先分類名: string
  取引先分類備考: string | null
  有効: boolean
}

/**
 * M取引先（取引先マスタ）
 */
export interface M取引先 extends AuditFields {
  取引先ID: string
  取引先名: string
  取引先分類ID: string
  インボイス登録番号?: string | null
  非課税取引先チェック_売上時: boolean
  非課税取引先チェック_仕入時: boolean
  取引先郵便番号: string | null
  取引先住所: string | null
  取引先電話番号: string | null
  取引先FAX番号: string | null
  取引先メールアドレス: string | null
  取引先備考: string | null
  有効: boolean
}

/**
 * M商品（商品マスタ）
 */
export interface M商品 extends AuditFields {
  商品ID: string
  商品名: string
  単位: string
  税率区分ID: number
  売上単価: string
  入数: number
  入数単位: string
  入数単価: string
  換算単位: string
  換算分子: number
  換算分母: number
  仕入単価: string
  商品分類ID: string
  商品備考: string | null
  有効: boolean
}

export interface M商品構成明細 {
  明細SEQ: number
  構成商品ID: string
  構成商品名?: string | null
  計算分子数量: number
  計算分母数量: number
  最小ロット構成数量?: number | null
  構成単位?: string | null
  構成商品備考: string | null
}

export interface M商品構成 extends AuditFields {
  商品ID: string
  商品名?: string | null
  単位?: string | null
  最小ロット数量: number
  生産区分ID: string
  生産区分名?: string | null
  生産工程ID: string
  段取分数?: number | null
  時間生産数量?: number | null
  商品構成備考: string | null
  有効: boolean
  明細一覧: M商品構成明細[]
}

export interface M生産区分 extends AuditFields {
  生産区分ID: string
  生産区分名: string
  生産区分備考: string | null
  配色枠?: string | null
  配色背景?: string | null
  配色前景?: string | null
  有効: boolean
}

/**
 * M配車区分（配車区分マスタ）
 */
export interface M配車区分 extends AuditFields {
  配車区分ID: string
  配車区分名: string
  配車区分備考: string | null
  配色枠?: string | null
  配色背景?: string | null
  配色前景?: string | null
  有効: boolean
}

// ==================== T系（トランザクション） ====================

/**
 * T配車（配車トランザクション）
 */
export interface T配車 extends AuditFields {
  配車ID: string
  配車日: string
  車両ID: string
  配車区分ID: string
  配車備考: string | null
  有効: boolean
}

export interface 伝票税額 {
  日付: string
  取引先ID: string | null
  非課税取引先: boolean
  伝票税抜金額: string
  伝票税額合計: string
  伝票税込金額: string
  明細: {
    税率区分ID: number
    税率区分名: string
    税率: string
    税抜金額: string
    税額: string
  }[]
}

/**
 * T商品仕入（商品仕入トランザクション）
 */
export interface T商品仕入明細 {
  明細SEQ: number
  商品ID: string
  商品名?: string | null
  単位?: string | null
  仕入数量: number
  換算分子: number
  換算分母: number
  換算数量: number
  換算単位: string
  単価: string
  金額: string
  税率区分ID: number
  明細備考?: string | null
}

export interface T商品仕入 extends AuditFields {
  税額: 伝票税額
  取引先ID: string | null
  非課税取引先: boolean
  仕入伝票ID: string
  仕入日: string
  仕入備考: string | null
  有効: boolean
  仕入商品件数?: number
  合計仕入数量?: number
  合計金額: string
  明細一覧: T商品仕入明細[]
}

/**
 * T商品売上（商品売上トランザクション）
 */
export interface T商品売上明細 {
  明細SEQ: number
  商品ID: string
  商品名?: string | null
  単位?: string | null
  売上数量: number
  単価: string
  金額: string
  税率区分ID: number
  明細備考?: string | null
}

export interface T商品売上 extends AuditFields {
  税額: 伝票税額
  取引先ID: string | null
  非課税取引先: boolean
  売上伝票ID: string
  売上日: string
  売上備考: string | null
  有効: boolean
  売上商品件数?: number
  合計売上数量?: number
  合計金額: string
  明細一覧: T商品売上明細[]
}

/**
 * T商品棚卸（商品棚卸トランザクション）
 */
export interface T商品棚卸明細 {
  明細SEQ: number
  商品ID: string
  商品名?: string | null
  単位?: string | null
  実棚数量: number
  明細備考?: string | null
}

export interface T商品棚卸 extends AuditFields {
  棚卸伝票ID: string
  棚卸日: string
  棚卸備考: string | null
  有効: boolean
  棚卸商品件数?: number
  合計実棚数量?: number
  明細一覧: T商品棚卸明細[]
}

// ==================== V系（ビュー） ====================

/**
 * V利用者（利用者ビュー - JOIN結果）
 */
export interface V利用者 extends C利用者 {
  権限名: string
}

/**
 * V車両（車両ビュー）
 */
export interface V車両 extends M車両 {
  // 追加のビュー固有フィールドがあればここに定義
}

/**
 * V生産工程（生産工程ビュー）
 */
export interface V生産工程 extends M生産工程 {
  // 追加のビュー固有フィールドがあればここに定義
}

/**
 * V商品分類（商品分類ビュー）
 */
export interface V商品分類 extends M商品分類 {
  // 追加のビュー固有フィールドがあればここに定義
}

/**
 * V取引先分類（取引先分類ビュー）
 */
export interface V取引先分類 extends M取引先分類 {
  // 追加のビュー固有フィールドがあればここに定義
}

/**
 * V取引先（取引先ビュー）
 */
export interface V取引先 extends M取引先 {
  取引先分類名?: string | null
}

/**
 * V商品（商品ビュー）
 */
export interface V商品 extends M商品 {
  税率区分名: string | null
  商品分類名?: string | null
}

export interface V商品構成 extends AuditFields {
  商品ID: string
  商品名?: string | null
  単位?: string | null
  最小ロット数量: number
  生産区分ID?: string | null
  生産区分名?: string | null
  生産工程ID?: string | null
  生産工程名?: string | null
  段取分数?: number | null
  時間生産数量?: number | null
  商品構成備考: string | null
  有効: boolean
  構成商品件数: number
  }

export interface V生産区分 extends M生産区分 {
}

/**
 * V配車区分（配車区分ビュー）
 */
export interface V配車区分 extends M配車区分 {
  // 追加のビュー固有フィールドがあればここに定義
}

/**
 * V配車（配車ビュー）
 */
export interface V配車 extends T配車 {
  車両名?: string
  配車区分名?: string
}

/**
 * V商品仕入（商品仕入ビュー）
 */
export interface V商品仕入 extends Omit<T商品仕入, '税額'> {
  税率区分ID: number
  税率区分名: string | null
  商品ID?: string | null
  商品名?: string | null
  単位?: string | null
  商品備考?: string | null
  仕入内容?: string
}

/**
 * V商品売上（商品売上ビュー）
 */
export interface V商品売上 extends Omit<T商品売上, '税額'> {
  税率区分ID: number
  税率区分名: string | null
  一覧行ID?: string
  明細SEQ?: number
  商品ID?: string | null
  商品名?: string | null
  単位?: string | null
  商品備考?: string | null
}

/**
 * V商品棚卸（商品棚卸ビュー）
 */
export interface V商品棚卸 extends T商品棚卸 {
  一覧行ID?: string
  明細SEQ?: number
  商品ID?: string | null
  商品名?: string | null
  単位?: string | null
  商品備考?: string | null
}

/**
 * V商品推移表（商品推移集計ビュー）
 */
export interface V商品推移表 {
  商品ID: string
  商品名: string
  仕入合計: number
  売上合計: number
  棚卸合計: number
  在庫数: number
}

/**
 * V採番（採番ビュー）
 */
export interface V採番 extends C採番 {
  // 追加のビュー固有フィールドがあればここに定義
}

/**
 * V権限（権限ビュー）
 */
export interface V権限 extends C権限 {
  // 追加のビュー固有フィールドがあればここに定義
}
