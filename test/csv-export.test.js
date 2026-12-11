'use strict';
const test=require('node:test'); const assert=require('node:assert/strict'); const {toCsv}=require('../lib/csv-export');
test('exports selected columns with CSV escaping',()=>assert.equal(toCsv([{name:'Asha, Reddy',note:'said "hello"'}],['name','note']),'name,note\r\n"Asha, Reddy","said ""hello"""'));
test('writes empty values for missing fields',()=>assert.equal(toCsv([{}],['name']),'name\r\n'));
test('rejects missing columns',()=>assert.throws(()=>toCsv([],[]),TypeError));
