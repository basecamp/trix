import { assert, test, testGroup } from "test/test_helper"

import UTF16String from "trix/core/utilities/utf16_string"

testGroup("UTF16String", () => {
  test("converts offsets in a very long string", () => {
    const string = UTF16String.box("a".repeat(200000))

    assert.equal(string.length, 200000)
    assert.equal(string.offsetToUCS2Offset(200000), 200000)
    assert.equal(string.offsetFromUCS2Offset(200000), 200000)
  })

  test("round-trips a very long string with surrogate pairs through its code points", () => {
    const ucs2String = "a😀".repeat(100000)
    const string = UTF16String.box(ucs2String)

    assert.equal(string.length, 200000)
    assert.equal(string.ucs2Length, 300000)
    assert.equal(UTF16String.fromCodepoints(string.codepoints).toString(), ucs2String)
    assert.equal(string.slice(1, 199999).toString(), ucs2String.slice(1, -2))
    assert.equal(string.offsetToUCS2Offset(200000), 300000)
    assert.equal(string.offsetToUCS2Offset(199999), 299998)
  })

  test("encodes surrogate pairs that straddle chunk boundaries", () => {
    const ucs2String = "a".repeat(8191) + "😀😁" + "b".repeat(8190) + "😂"
    const codepoints = [ ...Array(8191).fill(0x61), 0x1f600, 0x1f601, ...Array(8190).fill(0x62), 0x1f602 ]
    const string = UTF16String.fromCodepoints(codepoints)

    assert.equal(string.toString(), ucs2String)
    assert.deepEqual(UTF16String.box(ucs2String).codepoints, codepoints)
    assert.equal(string.offsetToUCS2Offset(8192), 8193)
    assert.equal(string.offsetToUCS2Offset(8193), 8195)
    assert.equal(string.offsetToUCS2Offset(16383), 16385)
    assert.equal(string.offsetToUCS2Offset(16384), 16387)
    assert.equal(string.slice(8191, 8193).toString(), "😀😁")
  })
})
