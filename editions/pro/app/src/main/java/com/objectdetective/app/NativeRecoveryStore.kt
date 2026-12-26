package com.objectdetective.app

import android.content.Context
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.AtomicFile
import org.json.JSONObject
import java.io.File
import java.nio.ByteBuffer
import java.security.KeyStore
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

// Only the rotated refresh token and provider-verified user ID are persisted,
// authenticated and encrypted using Android Keystore, in the no-backup directory.
internal class NativeRecoveryStore(context:Context) {
    private val file=AtomicFile(File(context.noBackupFilesDir,"od-native-account.enc"))
    private val alias="od_native_account_refresh_v1"
    private val aad=context.packageName.toByteArray(Charsets.UTF_8)
    private fun key(create:Boolean):SecretKey? {
        val store=KeyStore.getInstance("AndroidKeyStore").apply{load(null)}
        (store.getKey(alias,null) as? SecretKey)?.let{return it}
        if(!create)return null
        val generator=KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES,"AndroidKeyStore")
        generator.init(KeyGenParameterSpec.Builder(alias,KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT)
            .setBlockModes(KeyProperties.BLOCK_MODE_GCM).setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
            .setKeySize(256).setRandomizedEncryptionRequired(true).build())
        return generator.generateKey()
    }
    @Synchronized fun read():NativeAccountAuth.Recovery? {
        return try{
            val encrypted=file.openRead().use{input->
                val buffer=ByteArray(24000);var count=0
                while(count<buffer.size){val n=input.read(buffer,count,buffer.size-count);if(n<0)break;count+=n}
                require(count in 30 until buffer.size);buffer.copyOf(count)
            }
            val data=ByteBuffer.wrap(encrypted)
            require(data.get().toInt()==1)
            val length=data.get().toInt();require(length==12&&data.remaining()>length+16)
            val iv=ByteArray(length);data.get(iv)
            val payload=ByteArray(data.remaining());data.get(payload)
            val cipher=Cipher.getInstance("AES/GCM/NoPadding")
            cipher.init(Cipher.DECRYPT_MODE,key(false)?:throw IllegalStateException(),GCMParameterSpec(128,iv))
            cipher.updateAAD(aad)
            val record=JSONObject(String(cipher.doFinal(payload),Charsets.UTF_8))
            val recovery=NativeAccountAuth.Recovery(record.getString("userId"),record.getString("refreshToken"))
            require(NativeAccountAuth.validUserId(recovery.userId)&&NativeAccountAuth.validToken(recovery.refreshToken))
            recovery
        }catch(_:java.io.FileNotFoundException){null}catch(_:Exception){clear();null}
    }
    @Synchronized fun write(recovery:NativeAccountAuth.Recovery):Boolean {
        return try{
            require(NativeAccountAuth.validUserId(recovery.userId)&&NativeAccountAuth.validToken(recovery.refreshToken))
            val clear=JSONObject().put("userId",recovery.userId).put("refreshToken",recovery.refreshToken).toString().toByteArray(Charsets.UTF_8)
            val cipher=Cipher.getInstance("AES/GCM/NoPadding")
            cipher.init(Cipher.ENCRYPT_MODE,key(true)?:throw IllegalStateException())
            cipher.updateAAD(aad);val iv=cipher.iv;require(iv.size==12)
            val encrypted=cipher.doFinal(clear)
            val bytes=ByteBuffer.allocate(2+iv.size+encrypted.size).put(1.toByte()).put(iv.size.toByte()).put(iv).put(encrypted).array()
            val stream=file.startWrite()
            try{stream.write(bytes);file.finishWrite(stream)}catch(e:Exception){file.failWrite(stream);throw e}
            true
        }catch(_:Exception){clear();false}
    }
    @Synchronized fun clear(){
        try{file.delete()}catch(_:Exception){}
        try{KeyStore.getInstance("AndroidKeyStore").apply{load(null);deleteEntry(alias)}}catch(_:Exception){}
    }
}
