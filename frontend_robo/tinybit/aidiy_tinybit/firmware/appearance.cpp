#include "pxt.h"
#if MICROBIT_CODAL
#include "ble_gap.h"
#include "ble_advdata.h"
#endif

namespace carAppearance {
    //%
    void configure() {
#if MICROBIT_CODAL
        if (sd_ble_gap_appearance_set(0x08c1) != NRF_SUCCESS)
            return;

        // S113 supports a single advertising set. Preserve CODAL's parameters.
        static uint8_t advertisement[BLE_GAP_ADV_SET_DATA_SIZE_MAX];
        ble_advdata_t fields = {};
        fields.name_type = BLE_ADVDATA_FULL_NAME;
        fields.flags = BLE_GAP_ADV_FLAGS_LE_ONLY_GENERAL_DISC_MODE;
        fields.include_appearance = true;
        ble_gap_adv_data_t data = {};
        data.adv_data.p_data = advertisement;
        data.adv_data.len = sizeof(advertisement);
        if (ble_advdata_encode(&fields, advertisement, &data.adv_data.len) != NRF_SUCCESS)
            return;

        uint8_t handle = 0;
        sd_ble_gap_adv_set_configure(&handle, &data, NULL);
#endif
    }
}
