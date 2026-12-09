"use client";

import { ethers } from 'ethers';

import { lnr } from '@linagee/lnr-ethers-react';
import { toast } from 'react-hot-toast';
import LNR from '@/utils/lnrethers';

export function hydrateNames(items = []) {
    const seen = new Set();
    return items.filter(item => {
        if (!item || seen.has(item.domainBytecode)) return false;
        seen.add(item.domainBytecode);
        return true;
    }).map(item => {
        try {
            const domain = lnr.utils.bytes32ToDomain(item.domainBytecode);
            const [valid] = lnr.utils.isValidDomain(domain);
            const normalized = valid && lnr.utils.isNormalizedBytes(item.domainBytecode);
            return { ...item, domainUtf8: domain.slice(0, -3), valid, normalized };
        } catch {
            return { ...item, domainUtf8: item.domainUtf8 || 'INVALID', valid: false, normalized: false };
        }
    });
}

export async function waitForReceipt(transaction) {
    const toastId = toast.loading('Transaction pending…');
    try {
        const receipt = await transaction.wait();
        if (receipt.status !== 1) throw new Error('Transaction failed.');
        return receipt;
    } finally {
        toast.dismiss(toastId);
    }
}

export async function callLnrClass(provider, method, ...args) {
    const lnr = new LNR(ethers, provider);
    return lnr[method](...args);
}

export function registrar(provider) {
    return new LNR(ethers, provider);
}

export async function getController(provider, bytes) {
    const address = await registrar(provider).resolverContract.controller(bytes);
    return address === ethers.constants.AddressZero ? undefined : address;
}

export async function getOwner(provider, bytes) {
    const lnr = registrar(provider);
    const owner = await lnr.linageeContract.owner(bytes);
    if (owner === ethers.constants.AddressZero) return null;
    if (owner.toLowerCase() !== LNR.WRAPPER_ADDRESS.toLowerCase()) {
        return { owner, wrapped: 'unwrapped' };
    }

    const tokenId = await lnr.wrapperContract.nameToId(bytes);
    if (!tokenId.isZero()) {
        return { owner: await lnr.wrapperContract.ownerOf(tokenId), wrapped: 'wrapped', tokenId: tokenId.toString() };
    }

    const claimant = await lnr.wrapperContract.waitForWrap(bytes);
    return {
        owner: claimant === ethers.constants.AddressZero ? undefined : claimant,
        wrapped: 'In progress',
    };
}

export async function getWrapperStatus(provider, bytes, address) {
    const state = await getOwner(provider, bytes);
    if (state?.owner?.toLowerCase() !== address.toLowerCase()) return null;
    if (state.wrapped === 'wrapped') return 'unwrap';
    if (state.wrapped === 'In progress') return 'wrap';
    const claimant = await registrar(provider).wrapperContract.waitForWrap(bytes);
    return claimant.toLowerCase() === address.toLowerCase() ? 'transfer' : 'create';
}

export async function resolveOrReturn(signer, addressOrName){
    const lnr = new LNR(ethers, signer)
    try {

        if(ethers.utils.isAddress(addressOrName)){
          return(addressOrName)
        }
        else{
            let nameArg
            if(addressOrName.endsWith(".og")){
              nameArg = addressOrName
              }
            else{
              nameArg = addressOrName + ".og"
            }
            let addressResponse = await lnr.resolveName(nameArg)
            if(ethers.utils.isAddress(addressResponse)){
                return(addressResponse)
            }
            else{
                return(undefined)
            }
        }
      
      } catch (error) {
        
        return(undefined)
      }
}


export function textRecordContract(provider) {
    return new ethers.Contract(LNR.RESOLVER_ADDRESS, [
        'function getTextRecord(bytes32 name, string key) view returns (string)',
        'function setTextRecord(bytes32 name, string key, string value)',
        'function unsetTextRecord(bytes32 name, string key)',
    ], provider);
}

export function checkValid(nameString){
    const lnr = new LNR(ethers, undefined)

    try{

        let isValid = lnr.isNormalizedName(nameString)
        if(isValid ){
            return(isValid)
        } else{
            return(false)
        }

    } catch(e){
        console.log(e)
        return(false)
    }

}


export function getBytes(nameString){
    try{
        if(nameString.endsWith(".og")){
            nameString = nameString.slice(0,-3)
        }
        let bytes = lnr.utils.stringToBytes32(nameString)
        return bytes
    } catch(e){
        return undefined
        //console.log(e)
    }
}
